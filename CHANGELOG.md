# Changelog – Mano-Loader

**[Deutsch](#deutsch) · [English](#english)**

---

## Deutsch

### 1.0.5 – 20. Dezember 2026

Für Toast Flipper **1.0.6**.

- **Angepasst an Toast Flipper 1.0.6** (`MOD_GAME_VERSION`). Mods, die für 1.0.6 gemacht sind, passen damit zur Spielversion im Mods-Menü.
- Offline bleiben auch die neuen Server-Funktionen von 1.0.5 und 1.0.6 blockiert: die Geschenke des Winter-Events (senden und öffnen über den Server). Offline gibt es deshalb keine Geschenke vom Server. Zeiten, Likes, Veröffentlichen, das Krümelkonto auf dem Server und der Cloud-Spielstand bleiben wie bisher blockiert.
- Steam Workshop ist im Spiel noch ausgeschaltet und mit Mano-Loader nicht da.

### 1.0.4 – 18. Dezember 2026

Für Toast Flipper **1.0.4**.

- **Angepasst an Toast Flipper 1.0.4** (`MOD_GAME_VERSION`). Mods, die für 1.0.4 gemacht sind, passen damit zur Spielversion im Mods-Menü.
- **Community-Level offline:** Mit dem Schalter an lassen sich jetzt auch die neue Spielersuche und die Spielerprofile ansehen.
- **Geister mit Community-Level offline:** Geister anderer Spieler lassen sich jetzt laden, auch bei den Story-Leveln (Geister-Auswahl und 🏆-Bestenliste). Dafür darf das Spiel die Story-Bestenlisten lesen. Eigene Zeiten und Geister werden weiterhin nicht gesendet.
- **Spielstand kopieren:** Beim ersten Offline-Start mit leerem Mod-Spielstand fragt ein Fenster nach der Sprachauswahl, ob dein normaler Spielstand in den Mod-Spielstand kopiert werden soll. Dein normaler Spielstand wird dabei nur gelesen. Die Frage kommt nur einmal.
- Offline bleiben auch die neuen Server-Funktionen von 1.0.4 blockiert: das Krümelkonto auf dem Server, Titel-Käufe über den Server und das Hochladen des eigenen Profils. Zeiten, Likes, Veröffentlichen und der Cloud-Spielstand bleiben wie bisher blockiert.

### 1.0.3 – 14. Dezember 2026

Für Toast Flipper **1.0.3** (mit dem Spiel-Update vom Dezember).

- **Angepasst an das Spiel-Update vom Dezember** (ohne neue Versionsnummer).
- **Community-Level offline:** Mit dem Schalter an lassen sich jetzt auch die neuen Ersteller-Profile und die Rekord-Listen der Community-Level ansehen.
- Der **Challenge Run** geht jetzt auch offline, egal welche Mods an sind. Er läuft dann lokal auf deinem PC wie die Community-Level: Leben, geschaffte Level, Aufnahmen und Highscores werden nicht an den Server gesendet, die Highscores bleiben auf deinem PC. Mit dem Schalter **Community-Level offline** kommen die Level vom Server und die weltweite Challenge-Run-Bestenliste lässt sich ansehen. Ohne den Schalter kommen die Level nur aus deinen lokal veröffentlichten Leveln (die gibt es mit Developer Tools). Online läuft der Challenge Run ganz normal.
- Zeiten, Geister und Likes, Veröffentlichen und der Cloud-Spielstand bleiben blockiert.
- Neue Datei `LICENSE` mit den Lizenzbedingungen.

### 1.0.2 – 7. Dezember 2026

Für Toast Flipper **1.0.3**.

#### Spielstand
- **Online** spielst du jetzt mit deinem normalen Toast-Flipper-Spielstand, wie im Steam-Spiel.
- **Offline** (Online-Schalter aus oder eine Mod mit `"offline": true` an) benutzt die Kopie weiter ihren eigenen Spielstand (`Toast Flipper Mod`). Dein normaler Spielstand bleibt dann unberührt.
- Das Mods-Menü zeigt unter dem Online-Schalter, welcher Spielstand gerade benutzt wird.

#### Community-Level offline
- Neuer Schalter **Community levels offline** neben dem Online-Schalter: Offline lassen sich damit Community-Level laden und spielen.
- Dafür meldet sich das Spiel bei Steam an. Alle Server bleiben blockiert, außer dem, der die Community-Level lädt.
- Es werden keine Zeiten, Geister oder Likes gesendet, der Cloud-Spielstand und das Konto werden nicht berührt, und es gibt keine Achievements.
- Der Schalter erscheint nur, wenn das Spiel offline läuft.
- Neue Einstellung `MOD_OFFLINE_COMMUNITY` für den Startwert. Standard ist **aus**.

#### Sonstiges
- Ist eine Mod mit `"offline": true` an, ist der Online-Schalter ausgegraut, weil das Spiel dann ohnehin offline bleibt.
- Angepasst an Toast Flipper **1.0.3**.
- Schalter-Änderungen gelten ab dem nächsten Start.

### 1.0.1 – 5. Dezember 2026

Für Toast Flipper **1.0.2**.

#### Spielversion in der version.json
- Die `version.json` von Mano-Loader und von Mods kann jetzt mit `gameVersion` angeben, für welche Spielversion das Update gemacht ist (ein Text oder eine Liste).

#### Mano-Loader-Update mit Spiel-Update
- Ist eine neue Mano-Loader-Version für eine andere Spielversion gemacht, erscheint statt **Update** der Knopf **Update game & Mano-Loader** mit einer Anleitung: zuerst Toast Flipper in Steam aktualisieren, dann die Kopie starten und den Knopf klicken.
- Der Knopf schaltet alle Mods und Packs aus, kopiert die geänderten Spieldateien aus dem Steam-Ordner in die Kopie und installiert die neue Mano-Loader-Version.
- Danach werden die Mods wieder eingeschaltet, die zur neuen Spielversion passen. Die anderen bleiben aus, bis es ein Update für sie gibt.
- Dateien, die das laufende Spiel sperrt (z. B. die `.exe`), werden kopiert, sobald sich das Spiel schließt. Danach startet es von selbst neu.
- Hat Steam das Spiel noch nicht aktualisiert, wird nichts verändert, und es kommt ein Hinweis.
- Neue Einstellung `MOD_STEAM_FOLDER` für den Steam-Ordner des Spiels. Leer lassen, dann sucht Mano-Loader ihn selbst.

#### Mod-Updates
- Mod-Updates werden nur noch heruntergeladen, wenn sie zur installierten Spielversion passen. Sonst zeigt das Menü, dass zuerst das Spiel aktualisiert werden muss.

### 1.0.0 – 2. Dezember 2026

Erste Veröffentlichung. Für Toast Flipper **1.0.2**.

#### Mods-Menü
- Mods-Menü direkt im Spiel, öffnen mit **M**, schließen mit **M** oder **Esc**. Die Taste lässt sich ändern.
- Je ein eigener Tab für **Mods** und **Texture Packs**.
- Jede Mod zeigt Icon, Name, Version, Autor, Beschreibung und ihre Dateien.
- Ein Hinweis erscheint, wenn eine Mod für eine andere Spielversion gemacht ist.
- **Open folder** öffnet den Mods- bzw. Texture-Packs-Ordner. Die Ordner werden beim ersten Öffnen automatisch angelegt.
- **Restart game** erscheint, sobald eine Änderung einen Neustart braucht.

#### Mods und Texture Packs
- Mods mit einem Klick an- und ausschalten. Die Dateien der Mod werden gegen die Spieldateien getauscht, beim Ausschalten kommen die Originale zurück.
- Der Fortschritt beim Tauschen wird nach jeder Datei gespeichert. Auch nach einem Absturz lässt sich eine Mod deshalb wieder sauber ausschalten.
- Schlägt das Einschalten fehl, wird alles automatisch rückgängig gemacht.
- **Mod-Skripte:** Dateien in `src\mod-scripts\` werden zusätzlich ins Spiel geladen, ohne eine Spieldatei zu ersetzen. So laufen viele Mods nebeneinander.
- **Story-Level-Mods:** Mods können einzelne Story-Level ersetzen, zum Beispiel aus dem Dev Level Builder von Developer Tools. Eine Mod kann viele Level enthalten, und ein Mod-Update behält die gespeicherten Level.
- `README.md`, `CHANGELOG.md`, `LIESMICH.txt` und ähnliche Dateien direkt im Mod-Ordner bleiben dort und kommen nicht ins Spiel.
- **`mod.json`** mit Name, Version, Autor, Beschreibung, Spielversion, Icon, Update-Link und Offline-Angabe.

#### Reihenfolge
- **Reorder:** Mods und Texture Packs am ☰-Griff ziehen. Die Karte folgt der Maus, die anderen rutschen zur Seite.
- Mod-Skripte laden von oben nach unten.
- **Texture Packs** dürfen dieselben Dateien ändern, das obere gewinnt.
- **Mods** dürfen nicht dieselbe Datei ändern. Ausnahme sind Übersetzungsdateien, dort gewinnt die obere Mod.
- Nach dem Umsortieren werden betroffene Mods und Packs automatisch in der neuen Reihenfolge eingesetzt.

#### Updates
- **Mod-Updates** über `updateUrl` in der `mod.json`. Das Menü zeigt „Update available“ und einen **Update**-Button.
- **Mano-Loader-Updates** von `mano-craft.github.io/Mano-Loader`. Eine Update-Leiste erscheint nur, wenn ein Update bereitsteht.
- Vor dem Einspielen eines Mano-Loader-Updates wird die ZIP geprüft (Dateien vollständig, Versionsnummer, kein Syntaxfehler). Die alten Dateien werden gesichert.
- Nur https-Adressen werden akzeptiert.

#### Online und Spielstand
- **Online-Schalter** im Menü für Steam-Anmeldung und Online-Server. Standard ist **aus**, die Wahl wird gespeichert.
- Mods mit `"offline": true` halten das Spiel offline, solange sie an sind.
- Eigener Spielstand-Ordner (`Toast Flipper Mod`). Der normale Spielstand und Steam Cloud bleiben unberührt.
- **F12** öffnet die Entwicklerkonsole.

#### Sicherheit
- Die Dateien von Mano-Loader selbst können von keiner Mod ersetzt werden.
- Pfade außerhalb des Spielordners werden abgelehnt.

---

## English

### 1.0.5 – December 20, 2026

For Toast Flipper **1.0.6**.

- **Updated for Toast Flipper 1.0.6** (`MOD_GAME_VERSION`). Mods made for 1.0.6 match the game version in the mods menu.
- Offline, the new server features of 1.0.5 and 1.0.6 stay blocked too: the Winter Event gifts (sending and opening through the server). So offline there are no gifts from the server. Times, likes, publishing, the crumb account on the server and the cloud save stay blocked as before.
- Steam Workshop is still turned off in the game and is not there with Mano-Loader.

### 1.0.4 – December 18, 2026

For Toast Flipper **1.0.4**.

- **Updated for Toast Flipper 1.0.4** (`MOD_GAME_VERSION`). Mods made for 1.0.4 match the game version in the mods menu.
- **Community levels offline:** with the switch on, the new player search and player profiles can now be viewed too.
- **Ghosts with community levels offline:** other players' ghosts can now be loaded, also on story levels (ghost picker and 🏆 leaderboard). For this the game may read the story leaderboards. Your own times and ghosts are still not sent.
- **Copy your save:** on the first offline start with an empty mod save, a window after the language picker asks whether to copy your normal save into the mod save. Your normal save is only read. The question comes only once.
- Offline, the new server features of 1.0.4 stay blocked too: the crumb account on the server, buying titles through the server and uploading your own profile. Times, likes, publishing and the cloud save stay blocked as before.

### 1.0.3 – December 14, 2026

For Toast Flipper **1.0.3** (with the December game update).

- **Updated for the December game update** (without a new version number).
- **Community levels offline:** with the switch on, the new creator profiles and record lists of community levels can now be viewed too.
- The **Challenge Run** now also works offline, whatever mods are on. It then runs locally on your PC like the community levels: lives, beaten levels, recordings and highscores are not sent to the server, and the highscores stay on your PC. With the **Community levels offline** switch the levels come from the server and the global Challenge Run leaderboard can be viewed. Without the switch the levels come only from your locally published levels (Developer Tools has those). Online the Challenge Run works as normal.
- Times, ghosts and likes, publishing and the cloud save stay blocked.
- New `LICENSE` file with the license terms.

### 1.0.2 – December 7, 2026

For Toast Flipper **1.0.3**.

#### Save
- **Online** you now play with your normal Toast Flipper save, like in the Steam game.
- **Offline** (Online switch off or a mod with `"offline": true` on) the copy keeps using its own save (`Toast Flipper Mod`). Your normal save is not touched then.
- The mods menu shows under the Online switch which save is in use.

#### Community levels offline
- New switch **Community levels offline** next to the Online switch: while offline, community levels can be loaded and played.
- For this the game logs in with Steam. All servers stay blocked except the one that loads the community levels.
- No times, ghosts or likes are sent, the cloud save and the account are not touched, and there are no achievements.
- The switch only shows while the game plays offline.
- New setting `MOD_OFFLINE_COMMUNITY` for the start value. The default is **off**.

#### Other
- While a mod with `"offline": true` is on, the Online switch is greyed out, because the game stays offline anyway.
- Updated for Toast Flipper **1.0.3**.
- Switch changes apply from the next start.

### 1.0.1 – December 5, 2026

For Toast Flipper **1.0.2**.

#### Game version in version.json
- The `version.json` of Mano-Loader and of mods can now say with `gameVersion` which game version the update is made for (a text or a list).

#### Mano-Loader update with game update
- If a new Mano-Loader version is made for another game version, the bar shows the button **Update game & Mano-Loader** with instructions instead of **Update**: first update Toast Flipper in Steam, then start the copy and click the button.
- The button turns all mods and packs off, copies the changed game files from the Steam folder into the copy and installs the new Mano-Loader version.
- Then the mods that fit the new game version are turned on again. The others stay off until they have an update.
- Files the running game locks (e.g. the `.exe`) are copied as soon as the game closes. Then it starts again by itself.
- If Steam hasn't updated the game yet, nothing is changed and a hint shows.
- New setting `MOD_STEAM_FOLDER` for the game's Steam folder. Leave it empty and Mano-Loader finds it by itself.

#### Mod updates
- Mod updates are only downloaded if they fit the installed game version. Otherwise the menu says to update the game first.

### 1.0.0 – December 2, 2026

First release. For Toast Flipper **1.0.2**.

#### Mods menu
- Mods menu right inside the game: open it with **M**, close it with **M** or **Esc**. The key can be changed.
- One tab each for **Mods** and **Texture Packs**.
- Every mod shows its icon, name, version, author, description and files.
- A hint shows when a mod was made for another game version.
- **Open folder** opens the mods or texture packs folder. The folders are created automatically the first time.
- **Restart game** shows as soon as a change needs a restart.

#### Mods and texture packs
- Turn mods on and off with one click. The mod's files are swapped with the game's files; turning it off puts the originals back.
- The swapping progress is saved after every file, so a mod can still be turned off cleanly even after a crash.
- If turning a mod on fails, everything is undone automatically.
- **Mod scripts:** files in `src\mod-scripts\` are loaded into the game in addition to the game's own scripts, without replacing a game file. This way many mods run side by side.
- **Story level mods:** mods can replace single story levels, for example from the Dev Level Builder of Developer Tools. One mod can hold many levels, and a mod update keeps the saved levels.
- `README.md`, `CHANGELOG.md`, `LIESMICH.txt` and similar files directly in the mod folder stay there and don't go into the game.
- **`mod.json`** with name, version, author, description, game version, icon, update link and offline flag.

#### Order
- **Reorder:** drag mods and texture packs by their ☰ handle. The card follows the mouse while the others slide aside.
- Mod scripts load from top to bottom.
- **Texture packs** may change the same files; the higher one wins.
- **Mods** may not change the same file. Translation files are the exception: there the higher mod wins.
- After reordering, the affected mods and packs are put in again in the new order automatically.

#### Updates
- **Mod updates** through `updateUrl` in `mod.json`. The menu shows "Update available" and an **Update** button.
- **Mano-Loader updates** from `mano-craft.github.io/Mano-Loader`. An update bar shows up only when an update is available.
- Before a Mano-Loader update is installed, the zip is checked (all files there, a version number, no syntax error). The old files are kept as a backup.
- Only https addresses are accepted.

#### Online and save
- **Online switch** in the menu for the Steam login and the online servers. The default is **off**; the choice is saved.
- Mods with `"offline": true` keep the game offline while they are on.
- Separate save folder (`Toast Flipper Mod`). The normal save and Steam Cloud are not touched.
- **F12** opens the developer console.

#### Safety
- No mod can replace Mano-Loader's own files.
- Paths outside the game folder are refused.

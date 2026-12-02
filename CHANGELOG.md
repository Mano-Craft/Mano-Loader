# Changelog – Mano-Loader

**[Deutsch](#deutsch) · [English](#english)**

---

## Deutsch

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
- **Story-Level-Mods:** Mods können einzelne Story-Level ersetzen (zum Beispiel aus dem Level Builder).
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
- **Story level mods:** mods can replace single story levels (for example from the Level Builder).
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

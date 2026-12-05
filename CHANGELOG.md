# Changelog – Mano-Loader

**[Deutsch](#deutsch) · [English](#english)**

---

## Deutsch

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

---

## English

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

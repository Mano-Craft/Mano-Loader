# Changelog – Mano-Loader

**[Deutsch](#deutsch) · [English](#english)**

---

## Deutsch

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

---

## English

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

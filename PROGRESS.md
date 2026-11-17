# MédiSuivi — Progression

## État des checkpoints
- [x] CP1 — Mise en place du projet
- [ ] CP2 — Base de données
- [ ] CP3 — Paramètres (champs et statuts)
- [ ] CP4 — Patients et dossiers
- [ ] CP5 — Notifications, tray, démarrage auto
- [ ] CP6 — Tableau de bord et calendrier
- [ ] CP7 — Corbeille
- [ ] CP8 — Excel export/import
- [ ] CP9 — Sauvegarde et restauration
- [ ] CP10 — Build et vérification finale

## Prochaine étape
CP2 — Base de données.

## Décisions techniques
- **Versions** : Electron 45.3.4, electron-vite 6, Vite 8, React 19, TypeScript 5.9 (pas TS 7 natif, pour la stabilité), Tailwind 4 (plugin `@tailwindcss/vite`), better-sqlite3 13.2.
- **better-sqlite3 13** est livré avec des binaires précompilés N-API (`prebuilds/win32-x64.node`) qui fonctionnent dans Node *et* Electron : aucune recompilation native n'est nécessaire. Le script `postinstall` (`electron-builder install-app-deps`) reste en place par sécurité. Vérifié : `SQLite 3.54.1` chargé dans Electron.
- **npm 11 / allowScripts** : les scripts d'installation de better-sqlite3 et electron-winstaller ne sont pas exécutés (inutiles ici).
- **Pont IPC typé** : le contrat est dans `src/shared/api.ts` (interface `Api` + liste `API_CHANNELS`). Le preload expose `window.api.*` (chaque méthode = `ipcRenderer.invoke`) et `window.apiEvents` (événements main → renderer). Les erreurs sont enveloppées `{ok, data|error}` pour que les messages français arrivent intacts au renderer. Les handlers sont dans `src/main/handlers.ts` (typés contre `Api`).
- **Sécurité** : `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, CSP stricte, navigation et nouvelles fenêtres bloquées.
- **Hors ligne garanti** : `session.webRequest.onBeforeRequest` annule toute requête qui n'est pas locale (file:, data:, blob:, devtools: et le serveur Vite en dev uniquement).
- **Police** : Inter (woff2 latin + latin-ext, 400/500/600/700) copiée dans `src/renderer/src/assets/fonts`.
- **Routage** : mini routeur par hash (`src/renderer/src/lib/router.ts`), compatible `file://`.
- **Outil de test (dev uniquement)** : `MEDISUIVI_USERDATA=<dossier>` isole les données ; `MEDISUIVI_SNAPSHOT=<dossier> MEDISUIVI_ROUTES="/,/patients"` capture chaque page en PNG puis quitte. Ignoré dans l'app packagée.

## Lancer
- `npm install` puis `npm run dev`.

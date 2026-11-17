# MédiSuivi — Progression

## État des checkpoints
- [x] CP1 — Mise en place du projet
- [x] CP2 — Base de données
- [x] CP3 — Paramètres (champs et statuts)
- [x] CP4 — Patients et dossiers
- [ ] CP5 — Notifications, tray, démarrage auto
- [ ] CP6 — Tableau de bord et calendrier
- [ ] CP7 — Corbeille
- [ ] CP8 — Excel export/import
- [ ] CP9 — Sauvegarde et restauration
- [ ] CP10 — Build et vérification finale

## Prochaine étape
CP5 — Notifications, tray, démarrage automatique.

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

- **Base** (`src/main/db.ts`) : `userData/medisuivi.db`, WAL, `foreign_keys=ON`. Migrations = tableau de fonctions ; `settings.schema_version` = nombre de migrations appliquées. Ne jamais modifier une migration publiée, en ajouter une. Une base plus récente que l'app est refusée avec un message clair.
- **Conventions de dates** : dates `YYYY-MM-DD` (locales), RDV `YYYY-MM-DDTHH:mm` (local), horodatages techniques ISO UTC, alertes en millisecondes epoch.
- **Champs** : la `key` est générée à la création (slug du libellé) et ne change jamais au renommage. Nom/Prénom `locked` : renommables, toujours obligatoires, type texte, non masquables. Masquer un champ conserve les données ; la mise à jour d'un patient ne réécrit que les champs actifs.
- **Matricule** : unicité (insensible à la casse et aux espaces) parmi les patients non supprimés, vérifiée dans le main (erreur) et signalée dans le formulaire (avertissement en direct).
- **Statuts** : « Consulté » est `locked` (statut par défaut d'un nouveau dossier : non masquable, type figé). Suppression définitive refusée si utilisé (seulement masquable). Statut masqué = non proposé pour un nouveau changement mais conservé dans l'historique.
- **Dossiers** : le statut courant = dernier événement (date puis id). Le dossier est fermé si le dernier événement est de type `final` (et rouvert si on ajoute ensuite un statut non final). Tables `events` avec `updated_at` en plus (utile pour recalculer les alertes).
- **Alertes** : colonne `missed` ajoutée (alerte arrivée à échéance pendant que l'app était fermée).
- **Bus interne** `src/main/events-bus.ts` : chaque mutation appelle `dataChanged()` (recalcul des alertes + rafraîchissement de l'UI au CP5).
- **Test (dev)** : `MEDISUIVI_EVAL=<fichier.js>` exécute un script dans le renderer et affiche le résultat JSON.

- **UI** : kit maison dans `components/ui.tsx` (Button, Input, Modal, StatusBadge…) + `components/feedback.tsx` (toasts `useToast()` et confirmations `useConfirm()` en promesse). `lib/hooks.ts#useData` recharge automatiquement quand le main émet `data-changed`.
- **Paramètres** : onglets Champs patient / Statuts (Sauvegarde et Général ajoutés aux CP5/CP9). Réordonnancement par flèches haut/bas. Palette de 12 couleurs douces (`lib/labels.ts`).

- **Patients** : recherche instantanée côté renderer (insensible aux accents), filtre par statut actuel (+ « Sans dossier »), tri nom / dernière mise à jour. « Statut actuel » = statut du dossier ouvert le plus récent, sinon du dernier dossier. Toute modification d'un dossier met à jour `patients.updated_at`.
- **Dossiers** : formulaire unique `EventForm` (nouveau dossier / changer le statut / modifier un statut) qui s'adapte au type du statut. Un dossier clôturé peut être rouvert en choisissant un statut non final. Les statuts de l'historique peuvent être modifiés ou supprimés (sauf le dernier restant). Autocomplétion des hôpitaux déjà saisis.
- **Locale** : `app.commandLine.appendSwitch('lang', 'fr')` force les sélecteurs date/heure en français (jj/mm/aaaa, 24 h) quelle que soit la langue de Windows.
- **Piège test** : sous Git Bash, préfixer `MSYS_NO_PATHCONV=1` sinon `MEDISUIVI_ROUTES="/patients"` est converti en chemin Windows.

## Lancer
- `npm install` puis `npm run dev`.

# MédiSuivi — Progression

## État des checkpoints
- [x] CP1 — Mise en place du projet
- [x] CP2 — Base de données
- [x] CP3 — Paramètres (champs et statuts)
- [x] CP4 — Patients et dossiers
- [x] CP5 — Notifications, tray, démarrage auto
- [x] CP6 — Tableau de bord et calendrier
- [x] CP7 — Corbeille
- [x] CP8 — Excel export/import
- [x] CP9 — Sauvegarde et restauration
- [x] CP10 — Build et vérification finale
- [x] CP11 — Refonte visuelle « verre liquide » (thème clair / sombre)

## Prochaine étape
Tous les checkpoints sont terminés. En attente de la relecture / validation (rien n'a été poussé).

### À vérifier à la main (non testable automatiquement ici)
- Installer `release/MediSuivi-Setup-1.0.0.exe`, vérifier raccourcis Bureau + menu Démarrer, l'icône du tray, et une notification réelle avec le bouton de test (en dev) ou un vrai RDV.
- Redémarrer Windows : MédiSuivi doit démarrer caché dans le tray.
- Cliquer une notification depuis le Centre de notifications Windows (fonctionne tant que MédiSuivi tourne).

## Décisions techniques
- **Versions** : Electron 45.3.4, electron-vite 6, Vite 8, React 19, TypeScript 5.9 (pas TS 7 natif, pour la stabilité), Tailwind 4 (plugin `@tailwindcss/vite`), better-sqlite3 13.2.
- **better-sqlite3 13** est livré avec des binaires précompilés N-API (`prebuilds/win32-x64.node`) qui fonctionnent dans Node *et* Electron : aucune recompilation native n'est nécessaire. Le script `postinstall` (`electron-builder install-app-deps`) reste en place par sécurité. Vérifié : `SQLite 3.54.1` chargé dans Electron.
- **npm 11 / allowScripts** : les scripts d'installation de better-sqlite3 et electron-winstaller ne sont pas exécutés (inutiles ici).
- **Pont IPC typé** : le contrat est dans `src/shared/api.ts` (interface `Api` + liste `API_CHANNELS`). Le preload expose `window.api.*` (chaque méthode = `ipcRenderer.invoke`) et `window.apiEvents` (événements main → renderer). Les erreurs sont enveloppées `{ok, data|error}` pour que les messages français arrivent intacts au renderer. Les handlers sont dans `src/main/handlers.ts` (typés contre `Api`).
- **Sécurité** : `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, CSP stricte, navigation et nouvelles fenêtres bloquées.
- **Hors ligne garanti** : `session.webRequest.onBeforeRequest` annule toute requête qui n'est pas locale (file:, data:, blob:, devtools: et le serveur Vite en dev uniquement).
- **Refonte « verre liquide » (CP11)** : inspirée d'un composant 21st.dev (tableau de bord analytique en anglais), mais **pas copiée** : ce composant chargeait Google Fonts, une carte depuis jsdelivr, une photo distante et des liens d'achat, incompatibles avec le hors-ligne. Le style est reproduit en CSS local (`src/renderer/src/glass.css`) : fond « aurora » en dégradés, panneaux en verre (`glass`, `glass-stage`, `glass-strong`, `glass-card`), pastille de navigation qui glisse, tuiles qui basculent à l'entrée, compteurs animés, inclinaison 3D au survol, transition circulaire du thème (View Transitions). **Aucune dépendance ajoutée** (pas de GSAP, décision validée). Animations désactivées si Windows demande moins d'animations.
- **Thème sombre** : `data-theme="dark"` sur `<html>`, mémorisé dans `localStorage` (par poste, pas dans la base, donc non concerné par la sauvegarde/restauration). Les couleurs Tailwind (`slate-*`, teintes 50/100/200, encres 700–900) sont redéfinies en mode sombre dans `glass.css`, ce qui adapte tous les écrans sans les réécrire. Couleur `surface` (`bg-surface`) pour les fonds pleins (champs, menus, calendrier) ; ne plus utiliser `bg-white` pour un fond.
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

- **Commits** : CP5 et CP6 ont été développés ensemble et sont dans un seul commit (« Checkpoints 5 & 6 »).
- **Alertes (CP5)** — `src/main/alerts.ts` + `scheduler.ts` :
  - Vues SQL (migration v2) `v_appointments` / `v_exemptions` : pour chaque dossier non supprimé (patient non supprimé), seul le **dernier** RDV / la dernière exemption compte (un RDV reprogrammé remplace l'ancien).
  - `syncAlerts()` réconcilie la table `alerts` avec ce qui devrait exister pour les dossiers **ouverts** : création, remise à zéro si la date change (RDV modifié ⇒ nouvelle notification), suppression si le dossier/patient est supprimé, clôturé ou le RDV remplacé. Restaurer depuis la corbeille recrée les alertes.
  - Une alerte dont l'échéance est antérieure à la saisie de l'information n'est pas créée (RDV saisi 30 h avant ⇒ pas de rappel « 48 h »). Aucune nouvelle alerte créée avec plus de 7 jours de retard.
  - Planificateur : au démarrage, toutes les 60 s, à la sortie de veille / déverrouillage, et 300 ms après toute modification. Alerte affichée à l'heure ⇒ notification individuelle ; échue avant le démarrage de l'app ou affichée avec plus de 15 min de retard ⇒ marquée « manquée » (colonne `missed`) + notification groupée « N alertes manquées » (ou détaillée s'il n'y en a qu'une).
  - Clic sur une notification ⇒ ouvre la fenêtre sur le patient (événement `navigate`) et marque l'alerte vue.
  - `app.setAppUserModelId('ma.medisuivi.app')` dans l'app installée (doit correspondre à `appId` d'electron-builder) ; en dev, `process.execPath` pour que les notifications s'affichent sans raccourci.
- **Tray / démarrage** : fermer la fenêtre la masque (bulle d'info la 1re fois). Menu : Ouvrir MédiSuivi / Quitter. `requestSingleInstanceLock`. Démarrage Windows avec `--hidden` (fenêtre non affichée) ; activé par défaut au 1er lancement ; jamais enregistré depuis le mode dev.
- **Icônes** : générées sans dépendance par `node scripts/make-icons.mjs` (`resources/icon.png`, `resources/tray.png`, `build/icon.ico`).
- **Bouton de test (dev)** : Paramètres › Général › « Créer un RDV de test » (RDV à +48 h 2 min et +24 h 2 min ⇒ 2 notifications en 1–2 min). Refusé dans l'app installée. Vérifié : chemin « à l'heure » (2 notifications) et chemin « manquée » (app fermée pendant l'échéance ⇒ 2 alertes manquées au redémarrage).
- **Tableau de bord (CP6)** : « Patients actifs » = patients avec au moins un dossier ouvert. RDV à venir = 7 prochains jours (dès le début de la journée). Rappel de sauvegarde si aucune sauvegarde ou > 7 jours (seulement s'il y a des patients).
- **Calendrier** : grille mensuelle maison (lundi en premier), RDV en indigo, fins d'exemption en ambre ; inclut les dossiers clôturés. Onglets Paramètres pilotés par l'URL (`/parametres/champs|statuts|excel|sauvegarde|general`).
- **Corbeille (CP7)** : un patient supprimé emporte ses dossiers (ils réapparaissent avec lui) ; un dossier supprimé seul apparaît comme « Dossier ». Restaurer un patient dont le matricule a été réattribué est refusé avec un message clair. Suppression définitive = cascade SQL (dossiers, historique, alertes). Bouton « Vider la corbeille ».
- **Excel (CP8)** : onglet Paramètres › Excel (+ raccourci depuis Patients). Export : en-tête stylé, colonnes auto, ligne figée, filtre auto, vraies dates Excel (`dd/mm/yyyy`). RDV filtrés sur la période ; exemptions qui chevauchent la période. Import : 1re feuille non vide, 1re ligne = titres, association auto par nom (sans accents/casse), aperçu 10 lignes, dates acceptées en `jj/mm/aaaa`, `aaaa-mm-jj`, date Excel ou numéro de série ; listes de choix insensibles à la casse ; doublons de matricule (base + fichier) ignorés ; lignes invalides listées. Tout l'import est dans une transaction.
- **Test (dev)** : `MEDISUIVI_EXPORT_DIR` écrit les exports sans boîte de dialogue ; `MEDISUIVI_HOLD=<ms>` garde l'app ouverte après le script d'évaluation.

- **Sauvegarde (CP9)** — `src/main/backup.ts` : API `backup()` de better-sqlite3 vers `medisuivi-backup-YYYY-MM-DD-HHmm.db` (suffixe `-2`… si le nom existe), puis la copie est passée en `journal_mode=DELETE` (fichier unique, sans -wal/-shm) et vérifiée (`quick_check`). Dernier dossier mémorisé. Messages clairs si clé retirée / protégée / pleine.
- **Restauration** : le fichier est vérifié (table `settings`, `schema_version` ≤ version de l'app, `quick_check`) et son contenu affiché (patients, dossiers, date) avant confirmation. Copie de sécurité automatique dans `userData/sauvegardes-auto/avant-restauration-….db` (10 dernières conservées), fermeture de la base, remplacement, réouverture + migrations ; en cas d'échec, retour automatique à la copie de sécurité. Les réglages propres au PC (démarrage auto, dossier/date de dernière sauvegarde) sont conservés. La fenêtre se recharge ensuite.

- **Build (CP10)** : `electron-builder.yml` — appId `ma.medisuivi.app`, productName « MédiSuivi », exécutable `MediSuivi.exe`, NSIS x64 assisté en français, installation par utilisateur (`perMachine: false`, pas d'élévation), raccourcis Bureau + menu Démarrer, les données ne sont pas supprimées à la désinstallation. `npmRebuild: false` (prébuild N-API). Seul le binaire `win32-x64.node` de better-sqlite3 est embarqué. `resources/` (icônes) est désarchivé de l'asar car Windows a besoin de vrais fichiers pour le tray et les notifications (bug trouvé et corrigé pendant la vérification du paquet).
- **Vérification hors ligne** : aucune occurrence de `http://`, `https://` ni `fetch(` dans `src/` et les fichiers de configuration. Dans le bundle, seules des chaînes inertes de bibliothèques (liens de documentation, espaces de noms XML) ; aucun `fetch`/`XMLHttpRequest`/`WebSocket`. En plus, toute requête non locale est annulée à l'exécution. Le correcteur orthographique (qui téléchargerait des dictionnaires) est désactivé.
- **Paquet vérifié** : avec `ELECTRON_RUN_AS_NODE`, l'exécutable packagé charge better-sqlite3 (SQLite 3.54.1) et exceljs depuis l'asar ; icônes présentes dans `app.asar.unpacked`. L'app packagée n'a pas été lancée ici (elle aurait inscrit le démarrage automatique dans le registre de ce PC).
- **Non signé** : SmartScreen avertira au premier lancement (procédure décrite dans GUIDE.md).

## Lancer
- `npm install` puis `npm run dev`.
- Installeur : `npm run dist` → `release/MediSuivi-Setup-1.0.0.exe`.
- Icônes : `npm run icons`.

# MédiSuivi — Guide d’utilisation

MédiSuivi vous aide à suivre les militaires que vous orientez vers l’hôpital : rendez-vous, exemptions et historique de chaque orientation. Tout fonctionne **sans Internet** et les données restent **sur cet ordinateur**.

---

## 1. Installation

1. Double-cliquez sur `MediSuivi-Setup-1.0.0.exe`.
2. Suivez les étapes (aucun mot de passe administrateur n’est demandé).
3. Une icône **MédiSuivi** apparaît sur le Bureau et dans le menu Démarrer.

> Windows peut afficher « Windows a protégé votre ordinateur » : cliquez sur **Informations complémentaires** puis **Exécuter quand même**.

MédiSuivi se lance ensuite **automatiquement au démarrage de Windows**, discrètement, près de l’horloge (en bas à droite). Cela permet de recevoir les rappels même si vous n’avez pas ouvert le logiciel.

- **Fermer la fenêtre** (croix) ne quitte pas MédiSuivi : il continue de surveiller les rendez-vous.
- Pour le **rouvrir** : cliquez sur sa petite croix bleue près de l’horloge (elle peut être cachée sous la flèche **^**).
- Pour le **quitter vraiment** : clic droit sur cette icône → **Quitter**.

---

## 2. Ajouter un patient

1. Menu de gauche → **Patients**.
2. Bouton **Nouveau patient** (en haut à droite).
3. Remplissez les champs. Ceux marqués d’une étoile rouge \* sont obligatoires.
4. **Enregistrer**. La fiche du patient s’ouvre.

Si le **matricule** est déjà utilisé par un autre patient, un message orange vous prévient.

**Retrouver un patient** : tapez une partie du nom, du prénom ou du matricule dans la barre de recherche de la page **Patients**.

---

## 3. Ouvrir un dossier (une orientation)

Chaque fois que vous orientez un militaire vers l’hôpital, créez un **dossier** :

1. Ouvrez la fiche du patient.
2. Bouton **Nouveau dossier**.
3. Indiquez le **motif** (ex. : « Douleur au genou ») et le statut de départ (« Consulté » par défaut).
4. **Enregistrer**.

Un même patient peut avoir plusieurs dossiers (un par motif). Tout l’historique est conservé.

---

## 4. Changer le statut d’un dossier

Sur la fiche du patient, dans le dossier concerné, cliquez sur **Changer le statut**, puis choisissez :

| Statut | Ce qu’il faut remplir | Rappel automatique |
|---|---|---|
| **RDV fixé** | Date et heure du rendez-vous (hôpital et service si vous les connaissez) | **48 h** et **24 h** avant le rendez-vous |
| **Exempté** | Date de **début** et date de **fin** de l’exemption / du repos | **La veille de la fin**, à 08:00 |
| **Apte** | Rien de plus | Le dossier est **clôturé** |
| Autres (Consulté, Orienté hôpital, Retour, Hospitalisé…) | Une note si vous le souhaitez | — |

Le statut s’ajoute à la **chronologie** du dossier. Pour corriger une erreur, passez la souris sur une ligne de la chronologie : un crayon (modifier) et une corbeille (supprimer) apparaissent.

Si le rendez-vous est **reporté**, ajoutez simplement un nouveau statut « RDV fixé » avec la nouvelle date : les rappels sont recalculés automatiquement.

---

## 5. Les rappels

- Une **notification Windows** apparaît en bas à droite de l’écran. Cliquez dessus pour ouvrir directement la fiche du patient.
- Si l’ordinateur était **éteint** au moment d’un rappel, il apparaît au prochain démarrage dans l’encadré rouge **« Alertes manquées »** du **Tableau de bord**. Cliquez sur **Marquer comme vu** une fois traité.

Le **Tableau de bord** montre aussi les rendez-vous des 7 prochains jours et les exemptions en cours (surlignées en orange quand elles se terminent demain). Le **Calendrier** affiche le mois entier.

---

## 6. Sauvegarder sur une clé USB (à faire chaque semaine)

1. Branchez votre clé USB.
2. Menu **Paramètres** → onglet **Sauvegarde**.
3. **Sauvegarder maintenant**, puis choisissez la clé USB et cliquez sur **Sauvegarder ici**.
4. Un fichier `medisuivi-backup-AAAA-MM-JJ-HHmm.db` est créé sur la clé. Le message « Sauvegarde terminée » confirme l’opération.

MédiSuivi se souvient du dossier choisi. Un bandeau orange sur le Tableau de bord vous le rappelle si la dernière sauvegarde date de plus de 7 jours.

> Conservez plusieurs sauvegardes et rangez la clé en lieu sûr : elle contient des données médicales.

---

## 7. Restaurer une sauvegarde

À utiliser sur un nouvel ordinateur, ou pour revenir en arrière après une erreur.

1. Branchez la clé USB qui contient la sauvegarde.
2. **Paramètres** → **Sauvegarde** → **Restaurer une sauvegarde…**
3. Choisissez le fichier `medisuivi-backup-….db`.
4. Vérifiez la date et le nombre de patients affichés, puis cliquez sur **Remplacer mes données**.

⚠️ Les données actuelles sont **remplacées** par celles de la sauvegarde. Par précaution, MédiSuivi fait d’abord **automatiquement une copie de sécurité** de vos données actuelles (bouton **Copies de sécurité** pour les retrouver).

---

## 8. Autres fonctions utiles

- **Corbeille** : un patient ou un dossier supprimé va d’abord dans la Corbeille. Vous pouvez l’y **restaurer**, ou le **supprimer définitivement**.
- **Excel** (Paramètres → Excel, ou bouton « Import / export Excel » sur la page Patients) :
  - **Exporter** la liste des patients, les rendez-vous ou les exemptions d’une période ;
  - **Importer** une liste de patients depuis un fichier Excel (les matricules déjà présents sont ignorés).
- **Paramètres → Champs patient** : ajoutez des informations à demander (ex. : « Unité », « Date de naissance »). Retirer un champ ne supprime aucune donnée.
- **Paramètres → Statuts** : renommez, recolorez ou ajoutez des étapes du parcours.
- **Paramètres → Général** : activer / désactiver le lancement au démarrage de Windows.
- **Thème sombre / clair** : bouton en bas du menu de gauche. Le choix est mémorisé sur cet ordinateur.

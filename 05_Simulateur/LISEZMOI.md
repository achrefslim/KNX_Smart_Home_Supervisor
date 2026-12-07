# Interface KNX, Maison Schneider Electric

## Démarrer
Double-cliquez sur **`Lancer_interface.bat`** (dossier `Projet KNX Schneider`).
Une fenêtre noire s'ouvre (le serveur, à laisser ouverte) puis le navigateur affiche
`http://localhost:8765`.

## Ce que fait l'interface
Menu à gauche, 7 sections :
- **Maison** : maison en **3D** (glisser pour tourner, molette pour zoomer, clic sur une pièce ou une lampe)
  ou plan 2D ; choix de la pièce, scènes (tout éteindre, volets, mode de chauffage) et, pour la pièce,
  lumières, volets, chauffage (avec explication de ce que fait le régulateur) et capteurs simulés.
- **Activité du bus** : chaque télégramme écrit en phrase (qui parle, quoi, qui reçoit, lignes traversées),
  filtres par domaine et recherche.
- **Envoyer une commande** : en 3 étapes (fonction, valeur, trajet et récepteurs) puis résultat.
- **Installation** : les 4 sous-projets et leurs 19 appareils ; fiche détaillée de chaque appareil.
- **Vérification**, **Tests**, **Aide** (modes, synchronisation ETS, vocabulaire KNX).
- **Synchronisée avec ETS5** : l'interface lit directement les sous-projets SP1 à SP4 dans ETS
  (`C:\ProgramData\KNX\ETS5\ProjectStore`). Modifiez un sous-projet dans ETS puis **fermez le projet**
  (ETS enregistre à ce moment-là) : en 2 à 3 secondes l'interface se recharge et affiche la liste des
  changements. Sans ETS, elle lit les fichiers `.knxproj` du dossier `02_Projets_ETS`.
- **Simulation / Bus KNX réel** :
  - *Simulation* : les 19 appareils sont simulés à partir de leurs liaisons ETS.
  - *Bus KNX réel* : le PC rejoint le routage KNXnet/IP (multicast 224.0.23.12, port 3671), comme les
    routeurs 1.x.0 ; les commandes partent sur le vrai bus et l'affichage suit les vrais télégrammes.
    Le PC doit être sur le même réseau que les routeurs (Windows peut demander d'autoriser Python).
  En mode bus réel, l'interface demande d'abord leur état à tous les appareils (lecture de groupe) ;
  un état reste « inconnu » si aucun appareil ne répond.

## Tester le mode « Bus KNX réel » sans matériel
1. Lancez `Lancer_interface.bat` (le serveur et l'interface).
2. Lancez `Lancer_installation_virtuelle.bat` (Node.js requis) : une 2e fenêtre joue le rôle des
   19 vrais appareils sur le réseau KNX/IP (multicast 224.0.23.12).
3. Dans l'interface, cliquez **Bus KNX réel** : les états « inconnus » se remplissent avec les réponses.
4. Commandez une lampe ou un volet dans l'interface : la fenêtre de l'installation affiche le
   télégramme REÇU puis la réponse de l'actionneur, et l'interface suit cette réponse.
5. Dans la fenêtre de l'installation, tapez le numéro d'un bouton ou d'un capteur puis Entrée pour
   l'actionner « physiquement » : l'interface réagit au télégramme venu du réseau.
   `e` = état des appareils, `m` = menu, `q` = quitter.

### Démonstration : commander une lampe depuis ETS, l'interface suit
1. `Lancer_interface.bat`, puis `Lancer_installation_virtuelle.bat`.
2. ETS5 : bouton **ETS** (en haut à gauche) → onglet **Bus** → **Interfaces**. Dans « Interfaces trouvées »,
   cliquez la ligne qui affiche **224.0.23.12** (type « Routage IP ») puis **Sélectionner**.
3. **Moniteur de groupe** → **Démarrer**. Les télégrammes de la maison défilent déjà (températures…).
4. Dans l'interface, cliquez **Bus KNX réel** puis la pièce **Cuisine**.
5. Dans ETS : Adresse de groupe **1/0/0**, Valeur **Activé** → **Écrire**. La lampe de la cuisine s'allume
   dans l'interface (3D et tuile). Valeur **Désactivé** → **Écrire** : elle s'éteint.
   Autres essais : 2/4/0 = Activé (volet chambre descend), 3/1/1 en 9.001 = 23 (consigne chambre).
6. Dans « Activité du bus », la ligne indique « ETS (moniteur de groupe) demande Cuisine plafonnier : ON »
   puis « Actionneur 8 sorties 1.1.2 informe Cuisine plafonnier état : ON ».

Si l'interface ne réagit plus après avoir démarré ETS : attendez 15 s (le serveur se reconnecte seul)
ou cliquez **Simulation** puis à nouveau **Bus KNX réel**.

Avec le vrai matériel, la marche est la même sans l'étape 2 : le PC doit être sur le même réseau
que les routeurs IP programmés par ETS, et Windows doit autoriser Python sur le réseau privé.

## Fichiers
| Fichier | Rôle |
|---|---|
| `knx_lecteur.py` | Lit ETS5 (ou les `.knxproj`) + catalogues Schneider |
| `serveur_live.py` | Serveur web, surveillance d'ETS, pont KNX/IP |
| `installation_virtuelle.js` | Installation virtuelle sur le réseau KNX/IP (test du mode bus réel) |
| `moteur.js` | Comportement des appareils et bus simulé |
| `simulateur.html`, `style.css`, `app.js` | Interface (page, thème, logique) |
| `vue3d.js`, `maison_geo.js` | Maison 3D (three.js, dossier `vendor/`) et géométrie du plan |
| `tests/test_moteur.js` | 39 tests du moteur (`node tests/test_moteur.js`) |
| `tests/test_page.js` | 24 contrôles de l'interface dans un navigateur sans écran (jsdom) |

L'interface fonctionne aussi en ouvrant `simulateur.html` directement (sans synchronisation ETS ni bus réel).

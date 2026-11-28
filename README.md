# WebAppIA - Fonctionnalités et Spécifications

Ce document liste l'ensemble des fonctionnalités implémentées dans WebAppIA (`index.html`). **Aucune de ces fonctionnalités ne doit être supprimée** lors des modifications ou refactorisations.

## 1. Configuration et Connexion
- **Token GitHub (gt)** : Stocké en `localStorage`, utilisé pour authentifier les appels aux API GitHub (REST / Git API).
- **URL API compatible OpenAI (url)** : Stocké en `localStorage`, par défaut `https://generativelanguage.googleapis.com/v1beta/openai`.
- **Clé API (ak)** : Stocké en `localStorage` (pour Gemini / Google AI Studio ou autres fournisseurs compatibles).
- **Modèle (model)** : Stocké en `localStorage`, par défaut `gemini-2.5-flash`.
- **Dépôt (repo) & Branche (branch)** : Stockés en `localStorage`.
- **Bouton "Lister les modèles"** : Interroge l'endpoint `/models` pour récupérer et filtrer les modèles Gemini/OpenAI disponibles et alimenter le sélecteur.
- **Chargement automatique au démarrage** : Si un dépôt et un token sont configurés, le dépôt se charge automatiquement au démarrage (s'il n'y a pas de session locale ou en complément).

## 2. Gestion des Dépôts et Fichiers
- **Chargement du dépôt (handleLoad)** : Récupère la liste des fichiers du dépôt (arborescence récursive) via l'API GitHub (`/git/trees`) et télécharge le contenu des fichiers textuels/code.
- **Création de dépôt (handleCreateRepo)** : Permet de créer un nouveau dépôt GitHub public avec initialisation automatique (`auto_init:true`) et configuration optionnelle de GitHub Pages.
- **Explorateur de fichiers & Recherche** :
  - Liste de tous les fichiers du projet.
  - Indicateurs de statut : **A** (Ajouté), **M** (Modifié), **D** (Supprimé).
  - Barre de recherche en temps réel pour filtrer les fichiers par nom.
- **Éditeur de code (CodeMirror)** :
  - Intégration complète de CodeMirror (thème Dracula, numéros de ligne, pliage de code, coloration syntaxique adaptée selon l'extension : HTML, JS, CSS, JSON).
  - Synchronisation bidirectionnelle entre l'éditeur et l'état virtuel des fichiers (`fs`).

## 3. Publication et Versioning (GitHub Commit)
- **Publication automatique (handleCommit)** :
  - Détecte les fichiers modifiés/ajoutés/supprimés.
  - Incrémente automatiquement le numéro de version (`VERSION = "vX.Y.Z"`) dans `index.html` si trouvé.
  - Crée les blobs, un nouveau commit Git et met à jour la référence de la branche (`git/refs/heads/...`).
- **Changelog** : Affiche les 15 derniers commits du dépôt (message, auteur, date, SHA court) avec bouton d'actualisation.

## 4. Agent IA et Prompt (Function Calling)
- **Prompt textuel et multicanal** : Permet d'envoyer des instructions en langage naturel à l'IA.
- **Pièce jointe / Screenshot** : Permet de joindre une image (screenshot) avec le prompt pour que l'IA puisse analyser visuellement l'application ou l'interface.
- **Agent autonome (Function Calling / Outils)** : L'IA dispose d'une boucle d'exécution (jusqu'à 20 tours) avec les outils suivants :
  - `list_files` : Liste tous les fichiers du projet.
  - `read_file` : Lit le contenu d'un fichier.
  - `write_file` : Crée ou remplace un fichier complet.
  - `str_replace` : Modifie précisément une portion de texte dans un fichier (préféré pour éviter d'écraser du code).
  - `delete_file` : Supprime un fichier.
  - `search` : Cherche du texte à travers tous les fichiers du projet.

## 5. Aperçu en Temps Réel (Preview) & Débogage
- **Aperçu Live (Iframe)** :
  - Injection automatique des fichiers CSS et JS locaux (bundling à la volée dans l'iframe) pour tester instantanément l'application sans recharger le dépôt.
  - Injection d'un script de capture d'erreurs (`DBGJS`) pour remonter les `console.log`, `console.error` et erreurs d'exécution directement dans la section Debug de l'application parente.
- **Console de Debug complète (DebugSection)** :
  - Capture tous les logs console, erreurs JavaScript, rejets de promesses et requêtes `fetch` (avec suivi de durée, codes HTTP et statuts).
  - Compteur de bugs flottant en bas à droite de l'écran.
  - Boutons pour copier ou vider les logs de debug.
- **Sauvegarde locale automatique (Autosave)** : Sauvegarde l'état courant (`fs`, `orig`, `cur`) dans le `localStorage` (`webappia_autosave_state`) à chaque modification pour éviter toute perte de données en cas de rafraîchissement de la page.

# Namib Cockpit (Nuit de l'Info 2026)

Ce projet est repris à tour de rôle par plusieurs comptes Claude. La mémoire commune est dans le coffre Obsidian :

`C:\Users\nailb\OneDrive\Documents\Obsidian\Nuit-de-l-Info\`

## Règles strictes

### Au démarrage
Avant de coder ou de répondre, lire **toujours** ces deux fichiers :
1. `00-ETAT-PROJET.md` : objectif, architecture, et surtout la section **Handoff** (où on en est, prochaine étape exacte)
2. `01-TODO.md` : tâches en cours, à faire, terminées

Lire aussi `Décisions techniques.md` avant de toucher au rendu terminal, au stockage ou au déploiement.

### Pendant le travail
Noter toute décision technique importante ou toute résolution de bug complexe dans une note du dossier `Nuit-de-l-Info`. Ajouter une entrée datée dans `Décisions techniques.md`, ou créer une note dédiée et la lier depuis ce fichier.

### Avant de couper ou de finir
1. Mettre à jour la section **Dernière action effectuée (Handoff)** de `00-ETAT-PROJET.md` : statut, ce qui vient d'être fait, prochaine étape **exacte** (commande, fichier, URL).
2. Dans `01-TODO.md`, cocher ce qui est terminé, déplacer ce qui est en cours et ajouter les nouvelles tâches.
3. Pousser le code sur GitHub (`Qerp/namib-cockpit`), sinon le compte suivant ne le verra pas.

## Repères rapides
- `npm install` · `npm start` (port 3000) · `npm test` (vérifie toutes les règles du défi curl)
- Tous les textes sont dans `src/content.js`. Largeur terminal max : 78 colonnes.
- Le dossier `notes/` du dépôt contient les notes d'équipe (sujet, commandes du jury). La mémoire de travail des comptes Claude, elle, est dans le coffre ci-dessus.

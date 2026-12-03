# Commandes à montrer au jury

Remplacer `URL` par l'adresse du site. Sous Windows : `curl.exe`.

## 1. Accueil (éliminatoire)
```
curl -sL --max-time 10 URL
```

## 2. Parcours
```
curl -sL URL/meteo
curl -sL URL/carte
curl -sL URL/carte/18:00
curl -sL URL/checklist
curl -sL URL/missions
curl -sL URL/qg
```

La sortie du soir a lieu de 16:35 à 19:50 (heure du Namib, soit 15:35 à 18:50 en France). En dehors de ces heures, montrer `/carte/18:00` : l'explorateur fait le relevé à la station météo.

## 3. Interaction (visible des deux côtés)
```
curl -sL -d item=radio URL/checklist
curl -sL -d tache=panneaux URL/missions
curl -sL -d cl=50 URL/eau
curl -sL URL/vigilance
curl -sL -d code=XXXX -d etat=ok URL/vigilance
```
Avant, ouvrir `URL/qg` dans un navigateur à côté : la page se recharge toute seule toutes les 15 s, et les actions faites en terminal y apparaissent, marquées « terminal ».

## 4. Panache
```
curl -sL URL/radar
curl -sL URL/anim
```
Le jury lit d'abord une copie où seules les couleurs sont rendues : les images de `/anim` s'y empilent. `/radar` donne la même image, fixe, propre dans cette copie. `/anim` est pour la démo en direct.
```
```

## Remettre à zéro avant la démo
```
curl -sL -d reset=1 URL/checklist
```

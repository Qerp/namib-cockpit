# Commandes à montrer au jury

Remplacer `URL` par l'adresse du site. Sous Windows : `curl.exe`.

## 1. Accueil (éliminatoire)
```
curl -sL --max-time 10 URL
```

## 2. Parcours
```
curl -sL URL/meteo
curl -sL URL/checklist
curl -sL URL/missions
curl -sL URL/qg
```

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
curl -sL URL/anim
```

## Remettre à zéro avant la démo
```
curl -sL -d reset=1 URL/checklist
```

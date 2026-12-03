# Rendre le défi « curl-moi ça »

Ce qu'il faut faire, dans l'ordre, pour que le jury puisse taper sa commande et tomber sur notre application.

> **Où on en est (3 décembre, 22 h 20, heure de Paris)** : le site est en ligne sur **https://namib-cockpit.vercel.app**, la base Redis est branchée (`/sante` répond `ok redis`), `npm test` est vert sur l'adresse en ligne et les trois commandes du rendu ont été jouées. Les étapes 1 et 2 sont faites, sauf le test en 4G. L'équipe « Agents IA » est bien dans la liste « Ils relèvent le défi » (vérifié le 3 décembre). **Les deux rendus sont déposés** (3 décembre, 22 h 45, depuis le compte du leader) : d'abord le défi national, puis « curl-moi ça » avec le texte ci-dessous. La plateforme affiche « Rendu enregistré » pour les deux. Un rendu peut être remplacé jusqu'à 08:01 : *Voir les défis de mon équipe → Déposer le rendu*.

## Les heures à retenir

- La Nuit se termine **vendredi 4 décembre à 08:01** (heure de Paris). Après, le travail est figé. Visez un rendu **avant 7 h** pour garder de la marge.
- Le site doit rester en ligne **jusqu'au vendredi 11 décembre**, le jour où les résultats sortent.
- Le jury lit d'abord une copie enregistrée des réponses (seules les couleurs y sont rendues). Les dix meilleures équipes sont ensuite regardées en direct, animations comprises.

## Étape 0 : vérifier qu'on est bien inscrits au défi

1. Ouvrir la page du défi : https://www.nuitdelinfo.com/defis/01a22bfb-7700-71ba-8812-1cc70aa7f82b
2. Descendre jusqu'à « Ils relèvent le défi » et chercher le nom de notre équipe.
3. Les inscriptions aux défis sont **fermées**. Si l'équipe n'est pas dans la liste, prévenir tout de suite le correspondant de notre site, ou passer par le Discord de la Nuit (lien en bas de nuitdelinfo.com).

## Étape 1 : mettre le site en ligne (Vercel + Upstash)

Sans adresse publique, l'accueil n'est pas lisible par le jury, et l'accueil est éliminatoire. Cette étape est donc obligatoire.

### 1.1 Créer le projet

1. Aller sur https://vercel.com et se connecter avec le compte GitHub qui voit le dépôt `Qerp/namib-cockpit`.
2. *Add New… → Project*, puis *Import* sur `namib-cockpit`.
3. Ne rien changer aux réglages : `vercel.json` force déjà le préréglage « Other », la fonction `api/index.js` et le dossier `public/`.
4. Cliquer *Deploy* et attendre la fin (une minute environ).

### 1.2 Brancher la base Redis (indispensable pour l'interaction)

Sans base, chaque copie du serveur garde son propre état en mémoire. Une case cochée en terminal peut alors ne pas apparaître sur le site, et on perd les points de l'interaction.

1. Dans le projet Vercel : onglet *Storage → Create Database*.
2. Choisir **Upstash for Redis**, l'offre gratuite, région `iad1` (Washington) : c'est là que tournent les fonctions Vercel du compte gratuit, la base doit être à côté.
3. *Connect* au projet `namib-cockpit`, en cochant au moins *Production*.
4. Vercel ajoute seul les variables `KV_REST_API_URL` et `KV_REST_API_TOKEN`. Le code les lit déjà (`src/store.js`). Les noms `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` marchent aussi.

### 1.3 Redéployer

Les variables ne comptent que pour les nouveaux déploiements. Onglet *Deployments*, sur le dernier : menu `…` puis *Redeploy*.

### 1.4 Couper la protection des déploiements

*Settings → Deployment Protection* : mettre *Vercel Authentication* sur **Disabled**, ou au moins le limiter aux déploiements de prévisualisation, puis *Save*.

Sinon, curl reçoit une page de connexion Vercel au lieu de notre accueil. C'est éliminatoire.

### 1.5 Noter la bonne adresse

Prendre l'adresse de **production** affichée dans *Settings → Domains*, du genre `https://namib-cockpit.vercel.app`. Ne pas prendre l'adresse d'un déploiement précis, celle qui contient une suite de lettres au hasard : elle change à chaque mise à jour et peut rester protégée.

La noter dans [[Accueil]] (rubrique « Liens »).

## Étape 2 : tout vérifier sur l'adresse en ligne

Sous Windows, taper `curl.exe` (dans PowerShell, `curl` tout court lance une autre commande). Remplacer `URL` par l'adresse de production.

| Vérification | Commande | Ce qu'on doit voir |
|---|---|---|
| Accueil, la commande exacte du jury | `curl.exe -sL --max-time 10 URL` | le logo NAMIB, « Le propos », le cockpit, la liste des commandes |
| La base est branchée | `curl.exe -sL URL/sante` | `ok redis` (et pas `ok memoire`) |
| Toutes les règles d'un coup | PowerShell : `$env:BASE="URL"; npm test` puis `Remove-Item Env:BASE` · Mac/Linux : `BASE=URL npm test` | `Tout est vert.` à la fin |
| Le navigateur voit le site | ouvrir `URL` dans Chrome ou Firefox | le site avec le paysage du Namib |
| Autre réseau | partage de connexion 4G du téléphone, puis la commande de l'accueil | le même accueil (certains réseaux bloquent curl) |
| Interaction croisée | ouvrir `URL/qg` dans le navigateur, puis `curl.exe -sL -d item=radio URL/checklist` | 15 s plus tard, une ligne « terminal » dans le journal du QG |
| Radar animé | `curl.exe -sL URL/anim` dans Windows Terminal | le balayage tourne environ 3 s, puis l'image s'arrête |
| Une autre heure de la carte | `curl.exe -sL URL/carte/18:00` | l'explorateur à la station météo |

`npm test` coche la radio, valide une mission, boit 50 cl et répond à un contrôle de vigilance sur le site en ligne : c'est normal.

Si un test échoue, ne pas rendre une adresse cassée : corriger, pousser sur `main` (Vercel redéploie tout seul), puis revérifier.

Pour repartir d'un sac vide avant le rendu : `curl.exe -sL -d reset=1 URL/checklist`.

## Étape 3 : déposer le rendu sur nuitdelinfo.com

1. Aller sur https://www.nuitdelinfo.com et cliquer *Se connecter*. Chaque participant a son propre compte ; l'équipe se gère depuis le **tableau de bord**.
2. Dans le tableau de bord de l'équipe, ouvrir la partie des **défis** et choisir **« curl-moi ça »** (Othila Academy, hub Niort Tech).
3. Remplir le dépôt avec **exactement** ce que le défi demande, rien de plus (pas de vidéo, pas de dossier) :
   - l'adresse de la **racine** de l'application ;
   - **trois commandes curl** à essayer, dans l'ordre où le jury doit les lancer ;
   - le **nom de l'équipe** ;
   - une **adresse e-mail de contact** pour la remise du lot.
4. Enregistrer, recharger la page et vérifier que le rendu apparaît bien.
5. Rendre aussi le **sujet national** (même application, même adresse) dans sa propre rubrique.

> Si la commande officielle `curl -sL --max-time 10 URL` ne renvoie pas de texte sur la racine, le rendu n'est **pas évalué**. La relancer une dernière fois juste avant d'enregistrer.

> La page de dépôt n'est visible qu'une fois connecté : les noms exacts des champs peuvent varier. En cas de doute, demander sur le Discord de la Nuit.

### Texte prêt à coller

L'adresse et l'équipe sont remplies. Il reste à mettre l'e-mail de contact.

```
Adresse de la racine : https://namib-cockpit.vercel.app

Commandes à lancer, dans cet ordre :
1. curl -sL --max-time 10 https://namib-cockpit.vercel.app/carte/18:00
   La sortie du soir à 18:00 : carte ASCII, position de l'explorateur, robot mule, étapes.
2. curl -sL --max-time 10 -d item=radio https://namib-cockpit.vercel.app/checklist
   Action : coche la radio dans le sac. L'état change, et c'est visible aussi sur le site (https://namib-cockpit.vercel.app/checklist).
3. curl -sL --max-time 10 https://namib-cockpit.vercel.app/qg
   Le QG voit l'action dans son journal, marquée « terminal » (le site écrit au même endroit).

Équipe : Agents IA
Contact pour le lot : e-mail de Noa Bonello (pas écrit ici : le dépôt est public)
```

Pourquoi ces trois-là : la racine est déjà lue par la commande officielle (l'accueil liste toutes les commandes). Les trois commandes montrent ensuite le parcours et le panache (la carte), l'interaction (le sac), puis son effet vu depuis le QG. Aucune ne contient de `?`, que zsh (Mac) refuserait sans guillemets.

`/carte/18:00` a été vérifié en ligne le 3 décembre : le `:` du chemin passe bien la réécriture de Vercel (200, 0,23 s).

## Étape 4 : jusqu'au 11 décembre

- **Ne rien supprimer** : ni le projet Vercel, ni la base Upstash, ni le dépôt GitHub.
- **Ne plus pousser sur `main` après 08:01** : Vercel redéploie à chaque push, et le site en ligne doit rester celui de la Nuit. Pour continuer à bricoler, travailler sur une autre branche.
- Une fois par jour, relancer `curl.exe -sL --max-time 10 URL` et `curl.exe -sL URL/sante` pour vérifier que tout répond.
- Les actions du jury modifient l'état (sac, missions, eau, journal) : c'est voulu, ne pas y toucher.

Pour la démo en direct : voir [[Commandes jury]].

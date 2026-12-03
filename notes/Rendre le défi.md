# Rendre le défi « curl-moi ça »

Ce qu'il faut faire, dans l'ordre, pour que le jury puisse taper sa commande et tomber sur notre application.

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
2. Choisir **Upstash for Redis**, l'offre gratuite, et une région en Europe (Francfort ou Irlande).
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
3. Dans le champ du rendu, coller **l'adresse de production seule**, par exemple `https://namib-cockpit.vercel.app`. Pas de chemin, pas de `?nocolor` : le jury ajoute lui-même `curl -sL --max-time 10` devant.
4. S'il y a un champ de description, coller le texte ci-dessous.
5. Enregistrer, recharger la page et vérifier que le rendu apparaît bien.
6. Rendre aussi le **sujet national** (même application, même adresse) dans sa propre rubrique.

> La page de dépôt n'est visible qu'une fois connecté : les noms exacts des boutons peuvent varier un peu. En cas de doute, cherchez « rendu » ou « livrable » dans la fiche de l'équipe, ou demandez sur le Discord de la Nuit.

### Texte prêt à coller (remplacer `URL`)

```
Namib Cockpit : le cockpit de l'explorateur seul dans le Namib (sujet national Explorateur).
Une seule application, mêmes données : un navigateur voit le site, curl reçoit la version terminal (78 colonnes, UTF-8, couleurs ANSI).
Commande du jury : curl -sL --max-time 10 URL
Parcours : /meteo /carte /checklist /missions /eau /vigilance /qg /radar /anim /aide. Chaque écran finit par une ligne « Suite » vers le suivant.
Interaction : curl -sL -d item=radio URL/checklist (cocher la radio du sac), visible aussi sur URL/checklist et dans le journal de URL/qg.
Panache : courbe météo, carte ASCII de la sortie, radar du camp (/radar fixe, /anim animé en direct).
Lien avec le sujet : sur une liaison satellite lente, quelques Ko de texte suffisent (le poids de chaque réponse est affiché).
Code source : https://github.com/Qerp/namib-cockpit
```

## Étape 4 : jusqu'au 11 décembre

- **Ne rien supprimer** : ni le projet Vercel, ni la base Upstash, ni le dépôt GitHub.
- **Ne plus pousser sur `main` après 08:01** : Vercel redéploie à chaque push, et le site en ligne doit rester celui de la Nuit. Pour continuer à bricoler, travailler sur une autre branche.
- Une fois par jour, relancer `curl.exe -sL --max-time 10 URL` et `curl.exe -sL URL/sante` pour vérifier que tout répond.
- Les actions du jury modifient l'état (sac, missions, eau, journal) : c'est voulu, ne pas y toucher.

Pour la démo en direct : voir [[Commandes jury]].

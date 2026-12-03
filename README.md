# Namib Cockpit : Nuit de l'Info 2026 (sujet Explorateur + défi « curl-moi ça »)

Une seule application, deux clients :

| Client | Reçoit |
|---|---|
| Navigateur (`Accept: text/html`) | le site web normal |
| `curl -sL https://site` | la version terminal : texte UTF-8, 78 colonnes, couleurs ANSI |

## Le sujet

Sujet national : « L'assistance numérique d'un explorateur en conditions extrêmes » (mission *Seul dans le Namib*).
Le cockpit sert aussi en texte brut : sur une liaison satellite lente, quelques Ko de texte valent mieux qu'une page web.

Textes et listes : [`src/content.js`](src/content.js). Capteurs simulés : [`src/sim.js`](src/sim.js).
Le web et le terminal lisent les mêmes données via [`src/model.js`](src/model.js).

## Écrans terminal

```
curl -sL URL/                                 cockpit : propos, constantes, alertes, commandes
curl -sL URL/meteo                            météo, courbe du jour, prévisions 4 jours
curl -sL URL/checklist                        sac de sortie
curl -sL -d item=radio URL/checklist          ACTION : cocher (retirer=ID, reset=1)
curl -sL URL/missions                         missions du jour
curl -sL -d tache=panneaux URL/missions       ACTION : valider (annuler=ID)
curl -sL URL/eau                              hydratation, eau bue aujourd’hui
curl -sL -d cl=50 URL/eau                     ACTION : boire (25, 50, 75 ou 100 cl)
curl -sL URL/vigilance                        code de vigilance chronométré
curl -sL -d code=N -d etat=ok URL/vigilance   ACTION : répondre (ok, fatigue, malaise)
curl -sL URL/qg                               vue du QG + journal web/terminal
curl -sL URL/anim                             radar animé (~3 s)
curl -sL URL/aide                             aide
```
`?nocolor` désactive les couleurs. Chaque action se voit aussi sur le site web, et inversement.

## En local

```
npm install
npm start          # http://localhost:3000
npm test           # vérifie toutes les règles du défi
```
Sans base configurée, l’état reste en mémoire (perdu au redémarrage).

## Déploiement (Vercel + Upstash Redis)

1. Poussez le dépôt sur GitHub, puis importez-le sur vercel.com (*Add New → Project*). Aucun réglage n'est nécessaire.
2. Dans le projet Vercel, allez dans *Storage → Create → Upstash (Redis)*, puis liez la base au projet. Les variables `KV_REST_API_URL` et `KV_REST_API_TOKEN` sont injectées automatiquement.
3. Redéployez.
4. Désactivez *Settings → Deployment Protection* pour la production, sinon curl reçoit une page de connexion.
5. Vérifiez sur l'URL de **production** :
   ```
   BASE=https://votre-projet.vercel.app npm test
   curl.exe -sL https://votre-projet.vercel.app
   ```
   Testez aussi depuis un autre réseau (4G).
6. Gardez le projet et la base en ligne **jusqu'au vendredi 11 décembre**.

`https://votre-site/sante` renvoie `ok redis` quand la base est bien branchée.

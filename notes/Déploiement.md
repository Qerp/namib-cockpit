# Déploiement

Détail complet dans le `README.md` à la racine du dépôt.

- [ ] Importer le dépôt `Qerp/namib-cockpit` sur vercel.com (*Add New → Project*)
- [ ] Storage → Upstash (Redis) → lier la base au projet
- [ ] Redéployer
- [ ] Settings → Deployment Protection : désactivée pour la production
- [ ] `URL/sante` répond `ok redis`
- [ ] `BASE=URL npm test` est entièrement vert
- [ ] Test depuis un autre réseau (4G du téléphone)
- [ ] Ne rien supprimer avant le **vendredi 11 décembre**

## En local
```
npm install
npm start
npm test
```

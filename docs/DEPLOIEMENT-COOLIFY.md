# Publication de Pita Libanais sur Coolify

## Deux sites à vérifier séparément

La fiche https://pppmtl.com/marques/pitalibanais dépend du dépôt PPP. La boutique dédiée est dans https://github.com/takatakca/pitalibanais.ca/pull/2 . Une mise à jour de la fiche ne publie pas la boutique.

## Avant le déploiement de la boutique

1. Confirmer la destination HTTPS dédiée et le DNS. Vérifier l’application, sa source GitHub, la branche main et sa file avant toute relance. Ne pas utiliser la ressource PPP pour le déploiement de la boutique.
2. Contrôler les conditions d'exploitation avec la personne responsable. Valider notamment la tarification du site, les coordonnées, le visuel et les textes juridiques. Les deux pages de contact sur les données décrivent le stockage local et l’accès au restaurant. Elles ne prouvent aucune approbation de la politique de confidentialité.
3. Préparer PostgreSQL avec un rôle applicatif limité. Appliquer dans l’ordre les quatre migrations de db/migrations avec arrêt sur erreur. Vérifier l’isolation du locataire pitalibanais. La CI PostgreSQL 16 utilise une base éphémère.
4. Configurer dans le service les paramètres documentés dans .env.example, dont DATABASE_URL, PUBLIC_SITE_URL et les secrets de session et de reçu. Conserver les secrets hors du dépôt et des journaux.
5. Vérifier l’identité et les identifiants de l’établissement auprès de Clover avant toute activation. La configuration attend CLOVER_ENV=production, CLOVER_MERCHANT_ID, CLOVER_ECOMM_PRIVATE_KEY, CLOVER_WEBHOOK_SECRET et CLOVER_API_TOKEN. Seul le menu NDG est relié au parcours direct dans le code. Saint-Léonard conserve son propre parcours téléphonique. Les liens courriel ouvrent une application cliente et ne confirment aucun envoi SMTP.
6. Attendre les tests du SHA courant et la revue de la PR. Le déploiement natif Coolify et le déclenchement par Actions doivent rester coordonnés pour éviter deux demandes simultanées.

## Construction et contrôle

- Construire avec VITE_SITE_BRAND=pitalibanais et NITRO_PRESET=node-server puis bun run build. Fournir le SHA Git complet dans SOURCE_COMMIT pendant la construction. Lancer node .output/server/index.mjs sur le port configuré.
- Le secours GitHub Actions dépend de PITALIBANAIS_DEPLOY_VIA_ACTIONS=true et des secrets PITALIBANAIS_COOLIFY_DEPLOY_WEBHOOK et PITALIBANAIS_COOLIFY_API_TOKEN. Il ne demande un déploiement qu’après la réussite de la CI d’un push sur main. Après un délai dépassé, vérifier la file avant de soumettre une nouvelle demande.
- Le journal Coolify doit indiquer finished sur le bon SHA. Le contrôle public vise https://pitalibanais.ca/healthz par défaut, ou PITALIBANAIS_HEALTHCHECK_URL pour l’hôte dédié confirmé. Vérifier status=ok, service=pitalibanais et commit égal au SHA de main qui a passé la CI. Un ancien conteneur en bonne santé ne suffit pas.
- Vérifier /api/mobile/v1/catalog avec une seule marque, ses 18 plats, les deux cuisines de 11 h à 23 h et des modes de commande cohérents avec les réglages réels. Vérifier aussi le contenu de /api/public/clover-menu et la disponibilité des photos.
- Contrôler les parcours mobile et ordinateur. Pour la fiche PPP, le contrôle Pita Libanais public checks teste les deux hôtes partagés sans soumission. Il rapporte le DNS de la boutique séparément.

Le mandat du 10 décembre exclut tout achat, paiement, commande réelle et envoi externe.

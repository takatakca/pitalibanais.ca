# Déploiement Pita Libanais sur Coolify — mode d'emploi (rien n'est déployé)

Signé : Taktak — 2026-12-09

Règles : LIVE seulement, jamais de mode test ; aucun WordPress ; MongoDB interdit (PostgreSQL sur Coolify seulement) ; aucun achat ni envoi externe sans l'accord de Matt.

## Ce qui est prêt dans le code
- Build : `NITRO_PRESET=node-server bun run build`, démarrage : `node .output/server/index.mjs` (port via `PORT`).
- Marque par défaut : `VITE_SITE_BRAND=pitalibanais`.
- Santé : `GET /healthz` → `{ status: "ok", service: "pitalibanais" }`.
- Schéma PostgreSQL : `db/migrations/0001` à `0004` (testé par la CI sur PostgreSQL 16).
- Le workflow `deploy-coolify.yml` ne s'exécute que si la variable de dépôt `PPPMTL_DEPLOY_VIA_ACTIONS` vaut `true` et que les secrets existent : inactif aujourd'hui.

## Ce que Matt doit fournir ou décider (je ne peux pas le faire seul)
1. Application Coolify + base PostgreSQL Coolify dédiée (rôle applicatif limité, pas SUPERUSER) → `DATABASE_URL`.
2. Clover : `CLOVER_MERCHANT_ID`, `CLOVER_ECOMM_PRIVATE_KEY`, `CLOVER_WEBHOOK_SECRET`, `CLOVER_API_TOKEN`, `CLOVER_ENV=production`.
3. Secrets : `PPP_ORDER_ACCESS_SECRET`, `PPP_ADMIN_ACCESS_TOKEN`, `PPP_ADMIN_SESSION_SECRET`.
4. Connexion TAKATAK (optionnelle) : `TAKATAK_OAUTH_CLIENT_ID/SECRET`, `TAKATAK_AUTH_ISSUER`.
5. Domaine : achat de pitalibanais.ca (.ca, prix public 26,39 $/an) puis DNS vers Coolify, et `PUBLIC_SITE_URL`.
6. Décision : appliquer ou non ×1,20 (livraison) et ×1,15 (ramassage) aux prix du site.

## Séquence une fois les accès donnés
1. Créer la base, appliquer les 4 migrations dans l'ordre (`psql -v ON_ERROR_STOP=1 -f ...`).
2. Renseigner les variables d'environnement ci-dessus (voir `.env.example`).
3. Déployer la branche `main` après fusion de la PR #2, vérifier `/healthz`, puis une commande réelle de bout en bout sur Clover.

# Pita Libanais — préparation DNS et application Coolify dédiée (sans publication)
**État relevé : 11 décembre 2026, 15 h 50 HNE.** Ce document est une **procédure de préparation**, pas une autorisation de configurer, acheter, fusionner, déployer, redémarrer ou transmettre des secrets.

## 1. Faits contrôlés, sans confusion entre les deux sites

- **Boutique dédiée** : \`pitalibanais.ca\`, \`www.pitalibanais.ca\` et \`pitalibanais.pppmtl.com\` ont chacun renvoyé Google DNS A **RCODE 3 / NXDOMAIN et 0 réponse** au contrôle du 11 décembre à 20:50:20 UTC ([Pita public checks, run 48856836766 tentative nº 2](https://github.com/takatakca/pitalibanais.ca/actions/runs/48856836766)). Aucun HTTPS/TLS ni \`/healthz\` du service **pitalibanais** n'est certifié.
- **Fiche déjà publiée sur PPP** : \`pppmtl.com/marques/pitalibanais\` et sa variante \`www\` ont passé **6/6** contrôles publics : HTTPS 200, 18 plats et 18 photos, NDG 6280 Somerled, Saint-Léonard 5839 Jean-Talon Est, 11 h–23 h, 450-999-4999; captures automatisées 390 et 1440 px sans erreur JS ou débordement. Réponse \`/healthz\` PPP = \`service:pppmtl\`, commit \`dd3c1f6fcb55508ff939e275b4413e25340a7d04\` (= PPP main). **Ceci ne prouve pas la boutique.**
- GitHub : [Pita PR nº 2](https://github.com/takatakca/pitalibanais.ca/pull/2) **ouverte, brouillon, clean**, base \`main\` non mise à jour; CI du commit antérieur \`69fd5eea8b5788e5cf19ab771f64e5a49a01fd50\` [48856836755](https://github.com/takatakca/pitalibanais.ca/actions/runs/48856836755) et public [48856836766](https://github.com/takatakca/pitalibanais.ca/actions/runs/48856836766) réussies. Les futurs commits doivent avoir **leur propre CI verte sur le SHA exact**.
- L'inventaire Drive du **27 octobre** classait \`pitalibanais.ca\` « domaine à commander »; celui du **30 octobre** mentionnait encore un paiement de domaine à traiter. Ce sont des notes historiques, **pas une preuve de non-enregistrement aujourd'hui**. La question de la propriété et de la délégation doit être résolue auprès du titulaire/registrar par Matt, sans achat par l'agent.

## 2. Feuille de qualification DNS : ce qui peut être lu, et ce qui manque

| Cible | Vérification passive | Résultat accepté après geste autorisé |
|---|---|---|
| \`pitalibanais.ca\` | Statut du domaine au registrar, délégation NS, DNSSEC/DS si actif, A/AAAA ou routage approuvé | Le titulaire confirme une zone maîtrisée et des enregistrements correspondant **uniquement** à l'entrée Coolify Pita |
| \`www.pitalibanais.ca\` | CNAME/A/AAAA et politique HTTPS/canonique | Redirection canonique cohérente, **sans changement du courriel/MX** |
| \`pitalibanais.pppmtl.com\` | Délégation sous zone PPP, A/AAAA/CNAME, autorisation de l'hôte PPP | Sous-domaine **facultatif**, sans redirection vers la caisse PPP ; le domaine principal reste prioritaire |
| Certificat TLS | Chaîne valide, bon hôte, expiration, redirections HTTPS | Accès public HTTPS valide, aucune erreur navigateur |
| Application dédiée | \`GET /healthz\`, sans cookie ni paiement | HTTP 200 JSON \`status:"ok", service:"pitalibanais", commit:<SHA exact déployé>\` |

**Ne PAS inventer** d'adresse IP depuis PPP, ON2GO ou un autre service. Ne pas déduire qu'un domaine est libre ou détenu par Matt à partir de NXDOMAIN. L'administration des NS chez le registrar peut différer de l'hébergeur de la zone; enregistrer les deux preuves avant tout changement. Préserver les enregistrements MX, SPF, DKIM, DMARC et autres services. Ne pas supprimer des DNS ou modifier une délégation pour réparer le web.

Commandes **de lecture uniquement** après accès à un environnement disposant du réseau (Windows ou Linux) :
\`\`\`sh
nslookup -type=NS pitalibanais.ca
nslookup -type=A pitalibanais.ca 8.8.8.8
nslookup -type=AAAA pitalibanais.ca 8.8.8.8
nslookup -type=CNAME www.pitalibanais.ca 8.8.8.8
nslookup -type=A pitalibanais.pppmtl.com 8.8.8.8
\`\`\`
Le registre .ca géré par la CIRA possède une API RDAP référencée par l'IANA, \`https://rdap.ca.fury.ca/rdap/\`. Une lecture de métadonnées de domaine ne doit pas être prise pour une preuve d'autorisation de transfert ou de modification. Toute adresse de destination et tout identifiant de compte doivent venir de l'application dédiée approuvée.

## 3. Application Coolify dédiée : configuration prête à examiner (pas appliquée)

| Paramètre de lecture | Valeur/critère préparé | Bloqueur restant |
|---|---|---|
| Source | \`takatakca/pitalibanais.ca\` | Confirmer **application UUID distinct** de PPP, projet/serveur/environnement, état de sa file |
| Branche de publication | \`main\` **après** fusion validée et CI du SHA courant | PR nº 2 encore en brouillon/non fusionnée |
| Installation/build | \`bun install --frozen-lockfile\`; \`VITE_SITE_BRAND=pitalibanais NITRO_PRESET=node-server bun run build\` | Vérifier stratégie de build réellement configurée dans Coolify |
| Démarrage | \`node .output/server/index.mjs\` et port \`PORT\` réellement exposé | Vérifier démarrage, réseau interne, proxy et healthcheck sans changer les réglages |
| Identité | \`PUBLIC_SITE_URL=https://pitalibanais.ca\`; \`VITE_SITE_BRAND=pitalibanais\`; \`PPP_TENANT_ID=pitalibanais\` | URL canonique et locataire à approuver avant production |
| Provenance | \`SOURCE_COMMIT\` = SHA Git complet de la construction | Comparer avec le SHA que Coolify déclare \`finished\` et \`/healthz\` sert |
| PostgreSQL | \`DATABASE_URL\` rôle limité pour le locataire, migrations \`0001\` à \`0004\` validées, sauvegarde et restauration inspectées | **Pas de PostgreSQL réel certifié**; la CI PostgreSQL 16 n'est qu'éphémère |
| Paiements | Clover par succursale et compte marchand vérifiés; NDG seulement dans le parcours direct actuellement | Comptes, tarifs, webhook, taxe, livraison, cueillette : décisions Matt |
| Courriel | SMTP réel à qualifier **sans envoi dans cette mission** | Les liens \`mailto:\` ne prouvent pas un serveur SMTP |

**Piège avéré dans le clone** : le \`.env.example\` général contient \`PUBLIC_SITE_URL=https://pppmtl.com\` et \`BMO_CREDITOR_NAME=PPP Pizzeria\`. Ne JAMAIS transférer cette identité, les secrets, les marchands ou les redirections PPP dans l'application Pita. Le modèle non actif [\`.env.pitalibanais.example\`](../.env.pitalibanais.example) sépare les seules valeurs d'identité visées et laisse tous les secrets **vides**.

**Déclencheurs doubles** : vérifier si Coolify Git App déploie automatiquement et si le mécanisme GitHub Actions est actif. Le workflow \`deploy-coolify.yml\` de Pita est une solution de secours : il exige **\`PITALIBANAIS_DEPLOY_VIA_ACTIONS=true\`** et la réussite d'une CI \`push\` sur **\`main\`**, puis la preuve du même SHA sur Coolify et \`/healthz\`. Ne pas activer les deux chemins simultanément, ne pas cliquer Redeploy et ne jamais publier la branche brouillon.

Le code réel [\`src/routes/healthz.ts\`](../src/routes/healthz.ts) retourne \`status:"ok"\`, \`service:"pitalibanais"\` et le commit fourni au build/runtime; un HTTP 200 ne prouve pas à lui seul Clover, PostgreSQL, SMTP ou les commandes.

## 4. Recette passive et seuil d'autorisation

1. **Sans Matt, dès maintenant** : lire DNS/NS/registrar publics, PR/CI, scripts et environnement **sans afficher secrets**, anciens journaux Coolify accessibles. Garder la fiche PPP comme témoin séparé; documenter dates, hôtes, SHA et codes HTTP.
2. **Décisions nécessaires** : Matt confirme la propriété du domaine, la cible Coolify avec son UUID, les deux marchands Clover, les horaires, les prix web/canaux, le logo et les textes juridiques. En cas de zone non déléguée, c'est au titulaire de traiter l'achat ou le renouvellement, sans intervention autonome.
3. **Après autorisation explicite de fusion/publication seulement** : publier un SHA \`main\` validé, constater \`finished\` dans la bonne application, DNS A/AAAA et TLS valides, puis \`/healthz\` avec SHA identique, catalogue mobile 18 plats, photos et restrictions NDG/Saint-Léonard.
4. **Parité ON2GO/Food Hub** : ne pas prendre les horaires de cuisine ou la caisse Clover partagée comme décision Pita; voir [ON2GO PR nº 35](https://github.com/takatakca/on2goca/pull/35) et [Food Hub PR nº 348](https://github.com/takatakca/foodhubca/pull/348). Aucun déploiement de ces PR avant arbitrage de Matt.
5. **Certificat 100 %** : seules des preuves en production de l'application Pita et de chaque composant requis peuvent débloquer le statut. **Aucune commande/paiement, aucune transaction, aucun envoi de courrier, aucun reset, aucune déconnexion** dans cette préparation.

**État de la présente procédure : DOCUMENTATION PRÊTE, DNS ET PITA LIVE NON CERTIFIÉS.** La recherche Boustan reste dans [\`docs/ANALYSE-CONCURRENT-BOUSTAN-2026-12-11.md\`](./ANALYSE-CONCURRENT-BOUSTAN-2026-12-11.md). Pas de données commerciales choisies ni de secrets enregistrés. Références générales : [IANA .ca](https://www.iana.org/domains/root/db/ca.html), [Coolify — déploiement Nixpacks](https://coolify.io/docs/applications/builds/nixpacks/deploy), [Coolify — paramètres application](https://github.com/coollabsio/coolify-docs/blob/main/content/docs/applications/configuration/general.mdx).

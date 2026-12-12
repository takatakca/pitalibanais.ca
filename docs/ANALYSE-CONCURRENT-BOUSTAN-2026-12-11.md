# Pita Libanais — analyse d'un concurrent direct : Boustan
**Date de recherche :** 11 décembre 2026 (HNE). **Statut :** documentation et propositions, pas une décision commerciale, tarifaire ou de déploiement.

## 1. Concurrent choisi et proximité de marché

**Boustan** est un concurrent direct crédible, car il commercialise à Montréal des pitas/shawarmas, falafels, bols, repas composés et plats libanais à emporter et en livraison, avec des établissements à proximité des deux secteurs où Pita Libanais affiche sa marque.

- **NDG :** Boustan, 6202, rue Sherbrooke Ouest, Montréal; Pita Libanais, 6280, avenue Somerled.
- **Saint-Léonard :** Boustan, 7230, boulevard Langelier, Saint-Léonard; Pita Libanais, 5839, rue Jean-Talon Est.

Sources publiques, consultation du 11 décembre 2026 :
- Boustan NDG, page de menu et commande : https://order.online/store/boustan-ndg-630548
- Boustan Saint-Léonard, menu FR et commande : https://order.online/fr-CA/store/boustan-boul-langelier-46811031
- Boustan, marque officielle : https://www.boustan.ca/
- Pita Libanais, fiche actuellement publiée sur PPP : https://pppmtl.com/marques/pitalibanais/

## 2. Benchmark public, sans transaction

| Fonction / article | Boustan NDG (page de commande) | Boustan Saint-Léonard (page de commande) |
|---|---|---|
| Classique Pita Poulet | 11,99 $ | 11,99 $ |
| Trio Pita Poulet Classique | 17,98 $ | 18,98 $ |
| Classique Pita Falafel | 9,35 $ | 9,35 $ |
| Bol régulier Poulet Shawarma | 20,69 $ | Non retenu comme prix de référence lors de ce relevé |
| Bol de riz Poulet Shawarma | 21,35 $ | 21,35 $ |
| Grand Bol Mixte Salade | 25,35 $ | 25,35 $ |

**Mises en garde :** les valeurs ci-dessus sont des prix **de plateformes de commande en ligne**, pas des prix magasin certifiés; ils peuvent varier selon le lieu, le canal, les promotions et le moment. La page Boustan Saint-Léonard a été recapturée le 11 décembre; celle de NDG affiche une extraction indexée plus ancienne. Les frais de livraison, taxes, suppléments et choix de modificateurs ne sont pas inclus. **Les sous-marins de Pita Libanais (7 po à 9,50 $ de base dans le catalogue v3) ne sont pas équivalents à un pita shawarma classique Boustan** : aucune comparaison directe de marge ou de prix ne peut être tirée de ces deux lignes.

## 3. Positionnement et expérience observables

**Atouts visibles chez Boustan :**
- Catégories commerciales explicites et navigables : pita classique, SAJ, pita au four, trios, bols, riz, poutine, menus enfants, desserts et boîtes pour groupes.
- Parcours présenté en **livraison** et en **cueillette**, moteur de recherche du menu sur la version Saint-Léonard, heures de commande par succursale, langue FR et catégories.
- Produits avec photos/description et format repas, ce qui permet une exploration facile du choix et des ventes additionnelles; certaines pages proposent aussi la commande groupée.

**Pita Libanais vérifié aujourd'hui :**
- La **fiche PPP** affiche 18 plats et 18 images distinctes, les deux adresses, 11 h–23 h quotidiennement et le téléphone 450-999-4999. Contrôle automatisé de la fiche sur 390 et 1440 px : 6/6 PASS le 11 décembre 2026.
- La **boutique dédiée** `pitalibanais.ca` n'est pas atteignable par ses trois noms publics, qui donnent tous Google DNS A `NXDOMAIN`. Un code et une CI verts ne prouvent pas que les transactions y fonctionnent.
- La **PR ON2GO nº 35** prépare un retrait du lien Clover partagé et des horaires de secours de marque, mais n'est pas fusionnée ni publiée. La parité des 18 articles avec ON2GO/Food Hub et les tarifs directs n'est pas certifiée.

## 4. Priorités proposées — aucune modification commerciale sans Matt

**P0 — Fiabilité avant acquisition :**
1. Corriger sous contrôle du détenteur la propriété/zone DNS et l'hébergement de `pitalibanais.ca`; certifier TLS, `/healthz` = `service:pitalibanais` et SHA du build, PostgreSQL et SMTP de production sans divulguer de secrets.
2. Confirmer la bonne caisse marchande par succursale et les autorisations de vente directe; empêcher une redirection vers la caisse générique d'une autre marque. Ne pas activer les paiements avant cette validation.
3. Arbitrer la source d'autorité des 18 plats, des photos, des horaires et des prix entre PPP, Food Hub et ON2GO. Tester les pages FR/EN sans effectuer de commande.

**P1 — Présentation du menu après certification :**
- Montrer clairement les familles déjà réellement disponibles (pitas, assiettes, salades, sous-marins, etc.) avec recherche, prix du canal autorisé, allergènes et options réelles; ne pas annoncer des familles non vendues.
- Ajouter, seulement sur inventaire et tarifs validés, une présentation simple des trios, bols, formats repas, végétarien/végane et commandes de groupe. S'inspirer des *fonctionnalités* de Boustan sans copier ses textes, images ou identité.
- Clarifier sur chaque établissement la disponibilité réelle de livraison/cueillette; distinguer l'horaire de restaurant de l'horaire d'acceptation de commandes.

**P2 — Mesures de qualification :**
- DNS/TLS et health SHA : vérification PASS sur le domaine indépendant.
- Menu : 18/18 références et photos attendues sur PPP, puis parité des éléments publiables sur ON2GO/Food Hub après arbitrage.
- Zéro lien marchand partagé non autorisé; zéro parcours d'achat Saint-Léonard envoyé à une caisse NDG.
- Accessibilité et mobile/ordinateur : tests sans transactions; suivi réel des erreurs de paiement, commandes et notification uniquement après activation autorisée.

## 5. Bloqueurs de décision maintenus

Matt doit confirmer : propriété et destination DNS/hébergement, horaire exact de chaque succursale, comptes Clover et contrats livraison/cueillette, tarifs de commande directe, correspondance des 18 items dans Food Hub/ON2GO, logo officiel et textes juridiques. Une suite de tests CI avec base PostgreSQL éphémère ne prouve pas PostgreSQL/SMTP **réels**. Pas de fusion/déploiement/DNS ni de commande, paiement ou courriel externe dans cette analyse.

**État de ce document :** analyse concurrentielle finie, **Pita Libanais non finalisé LIVE**. Réexaminer les prix Boustan au moment de toute décision, car les plateformes et les promotions changent.

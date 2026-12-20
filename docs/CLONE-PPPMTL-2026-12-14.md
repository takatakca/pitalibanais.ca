# Clone pppmtl → Pita Libanais — 2026-12-14 (Taktak)

Ordre de Matt (2026-12-14 18:22 EST) : clone exact de pppmtl dans chaque dépôt
de marque, sauf logo/textes/nom, plus les 72 adresses Revenu Québec.

- Source : `takatakca/pppmtl` main `3eb25f2b7e9f68342f9fd2d461a626fcfd32b02d` (lu sur GitHub, pas le local périmé).
- Recette BMBD.CA : `Dockerfile` + `.dockerignore` de BMBD adaptés à ce dépôt
  (pitalibanais.ca), `src/config/brands.ts` avec `DEFAULT_BRAND_ID = "pitalibanais"`
  (logo texte, nom, couleurs, textes et menu de la marque viennent de brands.ts).
- Canonique déjà dans la source : téléphone 450-999-4999, livraison 5,00 $
  (`DELIVERY_FEE_CENTS = 500`), menu v3.
- 72 entrées : `src/data/locations-72.public.json` contient les 67 entrées publiables avec adresse.
  Les 5 entrées en attente sont représentées uniquement par un décompte. Section
  « Centres d'achat desservis » câblée dans `/locations`.
- Documents existants du dépôt préservés (README, COMPANY-INFORMATION, audits) :
  non écrasés par le clone.
- Exclus du clone (comme BMBD/Pita) : `QUADRO-HOLDINGS/` (factures/courriels),
  `mobile/`, documents marketing PPP à la racine, workflows de déploiement PPP.
- Méthode réelle : branche créée depuis la branche clone antérieure taktak/clone-ppp-rebrand de ce dépôt (binaires et CI déjà présents), texte écrasé par le clone exact pppmtl@3eb25f2b. Le connecteur GitHub ne pousse que du texte
  UTF-8 et n'a pas la permission workflows (403 vérifié) : les 356 binaires
  et le fichier CI ne peuvent pas être poussés par cette voie.
- Aucun déplacement de domaine Coolify, aucun achat, aucun envoi externe.
  Le site live reste servi par l'app bmbd tant que Matt ne décide pas du
  déploiement de ce dépôt.
- Non prouvé : certification production (deep health, Clover, webhook, refund,
  impression, SMTP) héritée de pppmtl; à prouver par marque avant de déclarer
  100 %.

— Taktak

## 20 décembre 2026 — données publiques de l’annuaire

La version publique de la PR #2 conserve les 67 mêmes entrées et les mêmes champs d’adresse affichés par la PR #3. Elle indique les 10 adresses dont la vérification est incomplète et conserve uniquement le nombre de cinq entrées en attente. Le fichier brut est retiré de l’arbre du candidat. Les références fiscales, notes internes et adresses candidates restent hors de la source utilisée par le site. Les révisions historiques du dépôt conservent leurs anciens fichiers. Cette reprise porte seulement sur l’annuaire et ne règle pas les différences de catalogue et de support entre les PR #2 et #3.

— signé Codex / TAKATAK

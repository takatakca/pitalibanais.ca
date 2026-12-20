import { describe, expect, it } from "vitest";
import data from "@/data/locations-72.public.json";
import { confirmedCentres, pendingCentresCount } from "@/config/locations-72";

const PENDING_IDS = [6, 32, 60, 63, 68];
const ALLOWED_KEYS = [
  "address",
  "city",
  "id",
  "name",
  "postalCode",
  "province",
  "region",
  "verified",
];

describe("locations-72 (centres d'achat, version publique)", () => {
  it("expose 67 emplacements confirmés avec adresse et seulement un compte pour les 5 en attente", () => {
    expect(confirmedCentres).toHaveLength(67);
    expect(pendingCentresCount).toBe(5);
    expect(new Set(confirmedCentres.map((c) => c.id)).size).toBe(67);
    for (const c of confirmedCentres) {
      expect(c.address.length).toBeGreaterThan(0);
      expect(c.city.length).toBeGreaterThan(0);
      // Deux centres (code postal divergent) gardent leurs deux codes, séparés par « / ».
      for (const code of c.postalCode.split(" / ")) {
        expect(code).toMatch(/^[A-Z]\d[A-Z] \d[A-Z]\d$/);
      }
    }
  });

  it("n'embarque jamais un emplacement en attente", () => {
    for (const id of PENDING_IDS) {
      expect(confirmedCentres.some((c) => c.id === id)).toBe(false);
    }
  });

  it("ne garde que les champs d'affichage : aucune donnée interne ou fiscale dans le JS public", () => {
    for (const c of data.centres) {
      expect(Object.keys(c).sort()).toEqual(ALLOWED_KEYS);
    }
    const blob = JSON.stringify(data).toLowerCase();
    for (const marker of [
      "rq_reference",
      "ne pas publier",
      "tps",
      "tvq",
      "notes",
      "candidate",
      "address_verification",
      "source_url",
      "revenu",
    ]) {
      expect(blob).not.toContain(marker);
    }
  });

  it("marque « à confirmer » les adresses dont la vérification est incomplète", () => {
    const flagged = confirmedCentres.filter((c) => !c.verified);
    expect(flagged).toHaveLength(10);
    expect(confirmedCentres.filter((c) => c.verified)).toHaveLength(57);
  });
});

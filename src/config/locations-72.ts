/**
 * 72 emplacements centres d'achat (ordre de Matt, 2026-12-14) — fichier partagé
 * identique dans chaque dépôt de marque : src/data/locations-72.json.
 * 67 confirmés avec adresse; 5 pending sans adresse établie, masqués partout
 * (jamais inventer ni publier une adresse candidate).
 */
import data from "@/data/locations-72.json";

export interface CentreLocation {
  id: number;
  region: string;
  name: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
}

interface RawLocation {
  id: number;
  region: string;
  name: string;
  address: string | null;
  city: string | null;
  province: string;
  postal_code: string | null;
  status: string;
}

const raw = (data as { locations: RawLocation[] }).locations;

/** Seuls les emplacements confirmés avec adresse sont affichables. */
export const confirmedCentres: CentreLocation[] = raw
  .filter(
    (l): l is RawLocation & { address: string; city: string; postal_code: string } =>
      l.status === "confirmed" && !!l.address && !!l.city && !!l.postal_code,
  )
  .map((l) => ({
    id: l.id,
    region: l.region,
    name: l.name,
    address: l.address,
    city: l.city,
    province: l.province,
    postalCode: l.postal_code,
  }));

/** Nombre d'emplacements en attente (masqués, sans adresse publiée). */
export const pendingCentresCount = raw.filter((l) => l.status !== "confirmed").length;

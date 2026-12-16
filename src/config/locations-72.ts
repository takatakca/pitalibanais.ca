/**
 * Centres d'achat desservis — ordre de Matt du 2026-12-14, VERSION PUBLIQUE.
 *
 * Seuls les emplacements confirmés avec adresse sont embarqués (67 sur 72), avec sept champs
 * d'affichage et un indicateur « verified ». Le fichier partagé complet (références fiscales,
 * notes internes, adresses candidates des 5 emplacements en attente) n'entre jamais dans ce dépôt
 * ni dans le JavaScript public : aucune adresse candidate n'est inventée ni publiée.
 */
import data from "@/data/locations-72.public.json";

export interface CentreLocation {
  id: number;
  region: string;
  name: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  /** false : adresse transmise mais vérification incomplète, à afficher avec « adresse à confirmer ». */
  verified: boolean;
}

/** Emplacements confirmés avec adresse, les seuls affichables. */
export const confirmedCentres: CentreLocation[] = data.centres;

/** Nombre d'emplacements en attente : un simple compte, jamais de nom ni d'adresse. */
export const pendingCentresCount: number = data.pendingCount;

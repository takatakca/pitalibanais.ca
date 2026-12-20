import { useBrand } from "@/context/brand";
import { usePPP } from "@/context/ppp-store";
import { brandKitchen, brandPhone } from "@/config/brands";

export function PitaLibanaisKitchens() {
  const { t } = usePPP();
  const brand = useBrand();
  const phone = brandPhone(brand);
  const kitchens = brand.kitchens.map(({ kitchen }) => brandKitchen(brand, kitchen));

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {kitchens.map((kitchen) => {
        const address =
          kitchen.street + ", " + kitchen.city + ", " + kitchen.region + " " + kitchen.postalCode;
        const directions =
          "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(address);
        return (
          <li
            className="scroll-mt-28 space-y-2 border border-border bg-card p-5"
            id={"kitchen-" + kitchen.id}
            key={kitchen.id}
          >
            <h2 className="font-display text-2xl uppercase">{kitchen.area}</h2>
            <address className="not-italic">{address}</address>
            {kitchen.hours && (
              <p>
                {kitchen.hours.opens}–{kitchen.hours.closes}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <a className="font-semibold text-primary underline" href={"tel:" + phone.e164}>
                {phone.display}
              </a>
              <a className="font-semibold text-primary underline" href={directions}>
                {t("Directions", "Itinéraire", "Cómo llegar")}
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

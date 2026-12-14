import copy from "./menu-copy.json";
import labels from "./option-copy.json";
import type { GeneratedCategory, GeneratedItem, ModifierGroup } from "./catalog-types";

// Presentation only. Clover remains authoritative for IDs, prices, availability,
// modifier order, selection limits and the original French descriptions.
const items: Record<string, string[] | undefined> = copy.items;
type CategoryCopy = Required<
  Pick<GeneratedCategory, "nameEs" | "descriptionEs" | "descriptionFr" | "descriptionEn">
>;
const categories: Record<string, CategoryCopy | undefined> = copy.categories;
const groups: Record<string, string[] | undefined> = labels.groups;
const choices: Record<string, string[] | undefined> = labels.choices;

export function categoryCopy(category: GeneratedCategory): GeneratedCategory {
  const text = categories[category.id];
  return text ? { ...category, ...text } : category;
}

function localizeGroup(group: ModifierGroup): ModifierGroup {
  const wording = groups[group.labelFr];
  return {
    ...group,
    labelEn: wording?.[0] ?? group.labelEn,
    ...(wording?.[1] ? { labelEs: wording[1] } : {}),
    choices: group.choices.map((choice) => {
      const text = choices[choice.labelEn];
      return text?.[1]
        ? { ...choice, labelEn: text[0] ?? choice.labelEn, labelEs: text[1] }
        : choice;
    }),
  };
}

export function itemCopy<T extends GeneratedItem & { cloverItemId: string | null }>(item: T): T {
  // Use stable inventory IDs, and keep the existing poutine translations from the overlay.
  if (!item.cloverItemId) return item;
  const text = items[item.cloverItemId];
  return {
    ...item,
    ...(text?.[1] && text[2]
      ? { descriptionEn: text[0] ?? item.descriptionEn, nameEs: text[1], descriptionEs: text[2] }
      : {}),
    modifierGroups: item.modifierGroups.map(localizeGroup),
  };
}

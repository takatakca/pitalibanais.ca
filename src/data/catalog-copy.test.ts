import { describe, expect, it } from "vitest";
import { generatedItems } from "@/data/catalog.generated";

describe("PPP master combo descriptions", () => {
  it.each([6, 7, 8])("does not promise an unapproved fries substitution for combo %i", (number) => {
    const item = generatedItems.find((entry) => entry.id.startsWith(`combo-${number}-`));
    expect(item).toBeDefined();
    expect(item?.descriptionEn).not.toMatch(/or \d+ fries/i);
    expect(item?.descriptionFr).not.toMatch(/ou \d+ frite/i);
    expect(item?.descriptionEn).toContain("Pepsi");
    expect(item?.descriptionFr).toContain("Pepsi");
  });
});

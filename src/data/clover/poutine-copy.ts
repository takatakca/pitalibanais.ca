// Translations of the French Clover descriptions. Key by inventory ID so
// reassigning a site slot does not silently transfer its old ingredients.
type Translation = { nameEs: string; descriptionEn: string; descriptionEs: string };

export const poutineTranslations = new Map<string, Translation>([
  [
    "7BF0CQ2WDEY2R",
    {
      nameEs: "Poutine clásica",
      descriptionEn: "Classic Québec poutine with fries, cheese curds and gravy.",
      descriptionEs: "La clásica poutine de Quebec con papas fritas, queso en grano y salsa.",
    },
  ],
  [
    "TFF125JTRPYZ6",
    {
      nameEs: "Poutine de pollo shish taouk",
      descriptionEn: "Marinated, grilled shish taouk chicken over fries, cheese curds and gravy.",
      descriptionEs:
        "Pollo shish taouk marinado y a la parrilla sobre papas fritas con queso en grano y salsa.",
    },
  ],
  [
    "BGMKG4QVXZXV2",
    {
      nameEs: "Poutine de tacos",
      descriptionEn:
        "Fries, cheese curds and gravy topped with taco filling seasoned with Mexican spices.",
      descriptionEs:
        "Papas fritas con queso en grano, salsa y relleno de tacos sazonado con especias mexicanas.",
    },
  ],
  [
    "JJRB835A5C4V2",
    {
      nameEs: "Poutine completa",
      descriptionEn:
        "Our fully loaded poutine with fries, cheese curds, gravy and all the toppings.",
      descriptionEs:
        "Papas fritas con queso en grano, salsa y todas las guarniciones de la poutine completa.",
    },
  ],
  [
    "H9Q6YDCSNF218",
    {
      nameEs: "Poutine de gyros",
      descriptionEn: "Greek-style poutine with gyro meat, fries, cheese curds and gravy.",
      descriptionEs:
        "Poutine al estilo griego con carne de gyros, papas fritas, queso en grano y salsa.",
    },
  ],
  [
    "V8SW1SPAEYF5P",
    {
      nameEs: "Poutine italiana",
      descriptionEn: "Fries and cheese curds topped with Italian spaghetti sauce.",
      descriptionEs: "Papas fritas y queso en grano con salsa italiana para espaguetis.",
    },
  ],
  [
    "GHMMXTN9XTCEW",
    {
      nameEs: "Poutine con salchicha",
      descriptionEn: "Fries, cheese curds and gravy topped with sliced hot dog.",
      descriptionEs: "Papas fritas con queso en grano, salsa y trozos de salchicha de hot dog.",
    },
  ],
  [
    "AA5T55NBBQSCM",
    {
      nameEs: "Poutine de bistec",
      descriptionEn: "Fries, cheese curds and gravy topped with pieces of beef steak.",
      descriptionEs: "Papas fritas con queso en grano, salsa y trozos de bistec de res.",
    },
  ],
  [
    "0JWAY1VMJ2M2J",
    {
      nameEs: "Poutine con tocino",
      descriptionEn: "Fries, cheese curds and gravy topped with bacon.",
      descriptionEs: "Papas fritas con queso en grano, salsa y tocino.",
    },
  ],
  [
    "VNDJXW31BYDV8",
    {
      nameEs: "Poutine de shawarma",
      descriptionEn: "Lebanese-style poutine with shawarma meat, fries, cheese curds and gravy.",
      descriptionEs:
        "Poutine al estilo libanés con carne de shawarma, papas fritas, queso en grano y salsa.",
    },
  ],
]);

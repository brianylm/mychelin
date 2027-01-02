const COUNT_UNIT_PLURALS: Record<string, string> = {
  clove: "cloves",
  piece: "pieces",
  slice: "slices",
  stalk: "stalks",
  sprig: "sprigs",
  can: "cans",
  packet: "packets",
  head: "heads",
  leaf: "leaves",
  bunch: "bunches",
  pinch: "pinches",
  egg: "eggs",
};

const PLURAL_COUNT_UNITS = new Set(Object.values(COUNT_UNIT_PLURALS));

export function displayUnit(quantity: number | null, unit: string | null): string {
  if (!unit || quantity === null || quantity === 1) return unit ?? "";

  const normalized = unit.toLowerCase();
  if (PLURAL_COUNT_UNITS.has(normalized)) return unit;

  const plural = COUNT_UNIT_PLURALS[normalized];
  if (!plural) return unit;
  return unit[0] === unit[0].toUpperCase()
    ? plural[0].toUpperCase() + plural.slice(1)
    : plural;
}

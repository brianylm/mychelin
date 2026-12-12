// Small helpers that tell two similarly named recipes apart ("Stew soup"
// from Mum's book vs "Stew soup" from a blog): the main ingredients, with
// seasonings and pantry staples left out.

const STAPLE_WORDS = [
  "salt",
  "sea salt",
  "pepper",
  "white pepper",
  "black pepper",
  "sugar",
  "rock sugar",
  "brown sugar",
  "water",
  "hot water",
  "oil",
  "cooking oil",
  "vegetable oil",
  "sesame oil",
  "olive oil",
  "peanut oil",
  "light soy sauce",
  "dark soy sauce",
  "soy sauce",
  "oyster sauce",
  "fish sauce",
  "msg",
  "cornstarch",
  "corn starch",
  "cornflour",
  "corn flour",
  "tapioca starch",
  "shaoxing wine",
  "hua tiao wine",
  "cooking wine",
  "chicken stock powder",
  "chicken powder",
  "stock",
  "garlic",
  "ginger",
  "shallot",
  "shallots",
  "spring onion",
  "scallion",
  "ice",
];

const STAPLES = new Set(STAPLE_WORDS);

function cleanName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/,.*$/, "")
    .replace(/\b(fresh|chopped|minced|sliced|diced|cloves?|pieces?|of)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isStapleIngredient(name: string): boolean {
  const cleaned = cleanName(name);
  if (!cleaned) return true;
  if (STAPLES.has(cleaned)) return true;
  // "salt and pepper", "salt to taste"
  return /^(salt|pepper|sugar|water|oil)\b/.test(cleaned) && cleaned.split(" ").length <= 4;
}

/**
 * The first `max` non-staple ingredient names, in recipe order, deduped.
 * Falls back to the first ingredients when everything is a staple.
 */
export function mainIngredientNames(names: string[], max = 3): string[] {
  const seen = new Set<string>();
  const picked: string[] = [];
  for (const name of names) {
    const display = name.replace(/\(.*?\)/g, "").replace(/,.*$/, "").trim();
    const key = display.toLowerCase();
    if (!display || seen.has(key) || isStapleIngredient(name)) continue;
    seen.add(key);
    picked.push(display);
    if (picked.length >= max) return picked;
  }
  if (picked.length > 0) return picked;
  return names
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, max);
}

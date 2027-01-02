import { vocabularyTerms } from "./ingredient-vocabulary";

type CatalogIngredient = { name: string; category: string | null };

function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, " ");
}

function displayBase(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();
}

export function buildCategoryResolver(
  catalog: CatalogIngredient[]
): (ingredientName: string) => string | null {
  const byName = new Map(catalog.map((item) => [normalizeName(item.name), item.category]));
  const terms = new Map(vocabularyTerms().map((term) => [normalizeName(term.term), term.name]));
  const entries = catalog.map((item) => ({
    baseName: displayBase(item.name),
    category: item.category,
  }));

  return (ingredientName) => {
    const normalized = normalizeName(ingredientName);
    const exact = byName.get(normalized);
    if (exact != null) return exact;

    const canonicalName = terms.get(normalized);
    if (canonicalName) {
      const canonicalCategory = byName.get(normalizeName(canonicalName));
      if (canonicalCategory != null) return canonicalCategory;
    }

    const lastWord = normalized.split(" ").filter(Boolean).at(-1);
    if (!lastWord) return null;
    const candidates = new Set([lastWord]);
    if (lastWord.endsWith("s") && !lastWord.endsWith("ss")) {
      candidates.add(lastWord.slice(0, -1));
    }

    const matches = entries.filter(({ baseName }) =>
      [...candidates].some((word) => baseName === word || baseName.endsWith(` ${word}`))
    );
    if (!matches.length || matches.some(({ category }) => category == null)) return null;

    const categories = new Set(matches.map(({ category }) => category));
    return categories.size === 1 ? matches[0].category : null;
  };
}

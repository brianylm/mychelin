// Finds dishes in the user's own library whose names are the same as, or
// easily confused with, a new name, and proposes clearer alternatives.
// Rules only (no AI): instant, free, and the user always has the last word.

export interface NamedDish {
  id: number;
  title: string;
}

export interface SimilarDish<T extends NamedDish = NamedDish> {
  dish: T;
  match: "same" | "similar";
}

const FILLER = new Set(["the", "a", "an", "my", "our", "of", "with", "and", "style", "homemade", "recipe", "dish"]);
const PLACEHOLDER = /^(untitled( recipe)?|recipe notes|new recipe)$/i;
const HAN = /\p{Script=Han}/u;

export function isPlaceholderTitle(title: string | null | undefined): boolean {
  return !title?.trim() || PLACEHOLDER.test(title.trim());
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && /(ch|sh|x|ss|to)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function words(title: string): string[] {
  const clean = title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const all = clean.split(" ").filter(Boolean).map(singular);
  const kept = all.filter((word) => !FILLER.has(word));
  return kept.length > 0 ? kept : all;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(
        previous[j] + 1,
        row[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = row;
  }
  return previous[b.length];
}

function compare(a: string[], b: string[]): "same" | "similar" | null {
  if (a.length === 0 || b.length === 0) return null;
  const left = [...a].sort().join(" ");
  const right = [...b].sort().join(" ");
  if (left === right) return "same";

  // Chinese names have no spaces, so one name inside the other is the signal
  // (炸鸡 / 妈妈炸鸡). A single shared character is not.
  const joinedA = a.join("");
  const joinedB = b.join("");
  if (HAN.test(joinedA) && HAN.test(joinedB)) {
    const [short, long] = joinedA.length <= joinedB.length ? [joinedA, joinedB] : [joinedB, joinedA];
    return short.length >= 2 && long.includes(short) ? "similar" : null;
  }

  // Typos: "frid chicken" / "fried chicken".
  const spelledA = a.join(" ");
  const spelledB = b.join(" ");
  const longest = Math.max(spelledA.length, spelledB.length);
  if (longest >= 6 && editDistance(spelledA, spelledB) <= (longest >= 12 ? 2 : 1)) return "similar";

  // "Fried chicken" inside "Mum's spicy fried chicken". One shared word
  // ("chicken") is too weak: chicken rice is not fried chicken.
  const setA = new Set(a);
  const setB = new Set(b);
  const shared = [...setA].filter((word) => setB.has(word)).length;
  const smaller = Math.min(setA.size, setB.size);
  return shared >= 2 && shared === smaller ? "similar" : null;
}

export function findSimilarDishes<T extends NamedDish>(
  title: string,
  dishes: readonly T[],
  options: { excludeId?: number | null; limit?: number } = {}
): SimilarDish<T>[] {
  if (isPlaceholderTitle(title)) return [];
  const target = words(title);
  const found: SimilarDish<T>[] = [];
  for (const dish of dishes) {
    if (dish.id === options.excludeId || isPlaceholderTitle(dish.title)) continue;
    const match = compare(target, words(dish.title));
    if (match) found.push({ dish, match });
  }
  found.sort((x, y) => Number(y.match === "same") - Number(x.match === "same"));
  return found.slice(0, options.limit ?? 3);
}

export function hasSameName(
  title: string,
  dishes: readonly NamedDish[],
  excludeId?: number | null
): boolean {
  return findSimilarDishes(title, dishes, { excludeId, limit: 1 })[0]?.match === "same";
}

const QUALIFIERS = ["Mum's", "Ah Ma's", "Spicy", "Air fryer", "Weeknight", "Crispy"];
const HAN_QUALIFIERS = ["妈妈的", "阿嬷的", "香辣", "家常"];

function lowerFirstWord(title: string): string {
  const [first, ...rest] = title.split(" ");
  // Leave names and acronyms alone ("Hainanese", "XO"); lower plain words
  // only when the rest of the title is already lower case.
  const restIsLower = rest.length > 0 && rest.every((word) => word === word.toLowerCase());
  return restIsLower && /^[A-Z][a-z]+$/.test(first) ? [first.toLowerCase(), ...rest].join(" ") : title;
}

// Names that say what makes this one different. Anything already taken, or
// already part of the name, is skipped.
export function suggestDishNames(
  title: string,
  dishes: readonly NamedDish[],
  options: { familyMember?: string | null; excludeId?: number | null; limit?: number } = {}
): string[] {
  const base = title.trim().replace(/\s+/g, " ");
  if (isPlaceholderTitle(base)) return [];
  const isHan = HAN.test(base);
  const person = options.familyMember?.trim();
  const qualifiers = isHan
    ? HAN_QUALIFIERS
    : [...(person ? [`${person}${/['’]s$/.test(person) ? "" : "'s"}`] : []), ...QUALIFIERS];
  const seen = new Set<string>();
  const names: string[] = [];
  for (const qualifier of qualifiers) {
    const key = qualifier.toLowerCase();
    if (seen.has(key) || base.toLowerCase().includes(key)) continue;
    seen.add(key);
    const name = isHan ? qualifier + base : `${qualifier} ${lowerFirstWord(base)}`;
    // Compare spelled-out names: "Mum's fried chicken" must stay free even
    // though the matcher treats "Mum's" as close to the plain name.
    const taken = dishes.some(
      (dish) => dish.id !== options.excludeId && dish.title.trim().toLowerCase() === name.toLowerCase()
    );
    if (!taken) names.push(name);
  }
  return names.slice(0, options.limit ?? 4);
}

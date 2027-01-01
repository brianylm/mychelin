// Plate designs for the dish collection, and how a photo is framed on one.
// Pure helpers only: safe to import from both client and server.

export const PLATE_IDS = [
  "porcelain",
  "enamel",
  "nyonya",
  "celadon",
  "bluewave",
  "kopitiam",
  "claypot",
  "bananaleaf",
] as const;

export type PlateId = (typeof PLATE_IDS)[number];

export const PLATE_NAMES: Record<PlateId, string> = {
  porcelain: "White porcelain",
  enamel: "Blue-rim enamel",
  nyonya: "Nyonya pink",
  celadon: "Celadon",
  bluewave: "Blue wave",
  kopitiam: "Kopitiam green",
  claypot: "Claypot",
  bananaleaf: "Banana leaf",
};

export interface PlateFraming {
  // Shift as a fraction of the food circle's width; 0,0 is centred.
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export interface DishPlate extends PlateFraming {
  plate: PlateId;
  photoUrl: string | null;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const DEFAULT_FRAMING: PlateFraming = { offsetX: 0, offsetY: 0, zoom: 1 };

export function isPlateId(value: unknown): value is PlateId {
  return typeof value === "string" && (PLATE_IDS as readonly string[]).includes(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Keeps the photo covering the whole food circle: at zoom z the image can
// move at most (z - 1) / 2 of the circle's width before an edge shows.
export function clampFraming(framing: PlateFraming): PlateFraming {
  const zoom = clamp(Number.isFinite(framing.zoom) ? framing.zoom : 1, MIN_ZOOM, MAX_ZOOM);
  const limit = (zoom - 1) / 2;
  const safe = (n: number) => clamp(Number.isFinite(n) ? n : 0, -limit, limit) + 0;
  return { zoom, offsetX: safe(framing.offsetX), offsetY: safe(framing.offsetY) };
}

// Dishes saved before plates existed still get a varied, stable plate.
export function defaultPlateFor(recipeId: number): PlateId {
  return PLATE_IDS[Math.abs(Math.trunc(recipeId)) % PLATE_IDS.length];
}

// What to draw for a dish. Framing only applies to the photo it was made for.
export function resolvePlate(
  recipe: { id: number; imageUrl?: string | null; plate?: DishPlate | null }
): { plate: PlateId; framing: PlateFraming } {
  const saved = recipe.plate;
  const plate = saved && isPlateId(saved.plate) ? saved.plate : defaultPlateFor(recipe.id);
  const framing =
    saved && saved.photoUrl && saved.photoUrl === recipe.imageUrl
      ? clampFraming(saved)
      : DEFAULT_FRAMING;
  return { plate, framing };
}

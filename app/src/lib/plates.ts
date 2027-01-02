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
  // Side views: the food shows through the vessel's opening.
  "rooster-bowl",
  "nyonya-bowl",
  "celadon-bowl",
  "bluewave-bowl",
  "claypot-side",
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
  "rooster-bowl": "Rooster bowl",
  "nyonya-bowl": "Nyonya bowl",
  "celadon-bowl": "Celadon bowl",
  "bluewave-bowl": "Blue wave bowl",
  "claypot-side": "Claypot, side view",
};

export const SIDE_VIEW_PLATES: readonly PlateId[] = [
  "rooster-bowl",
  "nyonya-bowl",
  "celadon-bowl",
  "bluewave-bowl",
  "claypot-side",
];

export function isSideView(plate: PlateId): boolean {
  return SIDE_VIEW_PLATES.includes(plate);
}

// Where the photo sits, as percentages of the square drawing. Top-down plates
// use the round food well (radius 64 of 200); side views use the opening.
export interface FoodArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

const ROUND_AREA: FoodArea = { left: 18, top: 18, width: 64, height: 64 };
const BOWL_AREA: FoodArea = { left: 12, top: 23, width: 76, height: 24 };
const CLAYPOT_AREA: FoodArea = { left: 17, top: 30, width: 66, height: 21 };

export function foodAreaFor(plate: PlateId): FoodArea {
  if (plate === "claypot-side") return CLAYPOT_AREA;
  return isSideView(plate) ? BOWL_AREA : ROUND_AREA;
}

// How the photo is cut on a top-down plate. Side views use their opening.
export const DISH_SHAPES = ["circle", "flower", "soft-square", "scallop", "hexagon"] as const;
export type DishShape = (typeof DISH_SHAPES)[number];

export const DISH_SHAPE_NAMES: Record<DishShape, string> = {
  circle: "Circle",
  flower: "Flower",
  "soft-square": "Soft square",
  scallop: "Scalloped",
  hexagon: "Hexagon",
};

export function isDishShape(value: unknown): value is DishShape {
  return typeof value === "string" && (DISH_SHAPES as readonly string[]).includes(value);
}

function polarPolygon(radius: (angle: number) => number, points = 96): string {
  const coords: string[] = [];
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2 - Math.PI / 2;
    const r = radius(angle);
    const x = 50 + Math.cos(angle) * r;
    const y = 50 + Math.sin(angle) * r;
    coords.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${coords.join(", ")})`;
}

const SHAPE_CLIPS: Record<DishShape, string> = {
  circle: "circle(50% at 50% 50%)",
  flower: polarPolygon((a) => 50 * (0.86 + 0.14 * Math.abs(Math.cos(4 * a)))),
  // Superellipse |x|^4 + |y|^4 = 1.
  "soft-square": polarPolygon((a) => 50 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25) * 0.82),
  scallop: polarPolygon((a) => 50 * (0.93 + 0.07 * Math.abs(Math.cos(8 * a))), 160),
  hexagon: polarPolygon((a) => {
    const sector = Math.PI / 3;
    const local = ((a + Math.PI / 2) % sector + sector) % sector - sector / 2;
    return (50 * Math.cos(sector / 2)) / Math.cos(local);
  }, 120),
};

/** CSS clip-path for a photo on a top-down plate; side views use an ellipse. */
export function clipPathFor(plate: PlateId, shape: DishShape | null | undefined): string {
  if (isSideView(plate)) return "ellipse(50% 50% at 50% 50%)";
  return SHAPE_CLIPS[shape && isDishShape(shape) ? shape : "circle"];
}

export interface PlateFraming {
  // Shift as a fraction of the food circle's width; 0,0 is centred.
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export interface DishPlate extends PlateFraming {
  plate: PlateId;
  photoUrl: string | null;
  // Crop shape on a top-down plate; null means circle.
  shape?: DishShape | null;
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
// The original eight round plates. Defaults come only from these, so adding
// new plates never changes the plate an existing dish already shows.
export const ROUND_PLATES: readonly PlateId[] = PLATE_IDS.slice(0, 8);

export function defaultPlateFor(recipeId: number): PlateId {
  return ROUND_PLATES[Math.abs(Math.trunc(recipeId)) % ROUND_PLATES.length];
}

// What to draw for a dish. Framing only applies to the photo it was made for.
export function resolvePlate(
  recipe: { id: number; imageUrl?: string | null; plate?: DishPlate | null }
): { plate: PlateId; framing: PlateFraming; shape: DishShape } {
  const saved = recipe.plate;
  const plate = saved && isPlateId(saved.plate) ? saved.plate : defaultPlateFor(recipe.id);
  const shape = saved && isDishShape(saved.shape) ? saved.shape : "circle";
  const framing =
    saved && saved.photoUrl && saved.photoUrl === recipe.imageUrl
      ? clampFraming(saved)
      : DEFAULT_FRAMING;
  return { plate, framing, shape };
}

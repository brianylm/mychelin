import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  clampFraming, clipPathFor, DEFAULT_FRAMING, DEFAULT_PLATES, defaultPlateFor, foodAreaFor, hasShapes, isDishShape, isPlateId,
  isSideView, normalizePlateId, PHOTO_VESSELS, PLATE_IDS, PLATE_NAMES, resolvePlate, VESSEL_GROUPS, vesselImage,
} from "./plates";

describe("plate framing", () => {
  it("never lets the photo leave the food area", () => {
    expect(clampFraming({ offsetX: 0.4, offsetY: -0.4, zoom: 1 })).toEqual(DEFAULT_FRAMING);
    expect(clampFraming({ offsetX: 0.9, offsetY: -0.9, zoom: 2 })).toEqual({ offsetX: 0.5, offsetY: -0.5, zoom: 2 });
  });

  it("gives unstyled dishes a stable vessel, never the cup, and rejects unknown ids", () => {
    expect(defaultPlateFor(7)).toBe(defaultPlateFor(7));
    for (let id = 0; id < 60; id += 1) expect(defaultPlateFor(id)).not.toBe("kopitiam-cup");
    expect(DEFAULT_PLATES).toHaveLength(PLATE_IDS.length - 1);
    expect(isPlateId("rooster-bowl")).toBe(true);
    expect(isPlateId("nyonya")).toBe(false);
    expect(isPlateId("paper")).toBe(false);
  });

  it("drops the framing when the cover photo has changed", () => {
    const plate = { plate: "nyonya-plate" as const, photoUrl: "a.jpg", offsetX: 0.1, offsetY: 0, zoom: 2 };
    expect(resolvePlate({ id: 1, imageUrl: "a.jpg", plate }).framing.zoom).toBe(2);
    expect(resolvePlate({ id: 1, imageUrl: "b.jpg", plate })).toEqual({ plate: "nyonya-plate", framing: DEFAULT_FRAMING, shape: "circle" });
  });
});

describe("plates saved before the photographic set", () => {
  it("draws old drawn plate ids as their photographic twin", () => {
    expect(normalizePlateId("nyonya")).toBe("nyonya-plate");
    expect(normalizePlateId("enamel")).toBe("enamel-plate");
    expect(normalizePlateId("rooster-bowl")).toBe("rooster-bowl");
    expect(normalizePlateId("paper")).toBeNull();
    const legacy = { plate: "nyonya" as never, photoUrl: null, offsetX: 0, offsetY: 0, zoom: 1 };
    expect(resolvePlate({ id: 3, plate: legacy }).plate).toBe("nyonya-plate");
  });
});

describe("food areas and shapes", () => {
  it("puts side-view photos behind the opening and plate photos on top", () => {
    expect(isSideView("rooster-bowl")).toBe(true);
    expect(isSideView("nyonya-plate")).toBe(false);
    expect(hasShapes("nyonya-plate")).toBe(true);
    expect(hasShapes("rooster-bowl")).toBe(false);
    expect(hasShapes("cornflower-oval")).toBe(false);
    expect(foodAreaFor("nyonya-bowl").height).toBeLessThan(foodAreaFor("nyonya-bowl").width);
    for (const id of PLATE_IDS) {
      const a = foodAreaFor(id);
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.top).toBeGreaterThanOrEqual(0);
      expect(a.left + a.width).toBeLessThanOrEqual(100);
      expect(a.top + a.height).toBeLessThanOrEqual(100);
    }
  });

  it("cuts plates to the chosen shape, ovals to an ellipse and bowls to a heaped mound", () => {
    expect(clipPathFor("bluewhite-plate", "circle")).toMatch(/^circle\(/);
    expect(clipPathFor("bluewhite-plate", "flower")).toMatch(/^polygon\(/);
    expect(clipPathFor("bluewhite-plate", null)).toBe(clipPathFor("bluewhite-plate", "circle"));
    expect(clipPathFor("celadon-lotus-bowl", "flower")).toMatch(/^polygon\(/);
    expect(clipPathFor("cornflower-oval", "flower")).toMatch(/^ellipse\(/);
  });

  it("heaps side-view food above the rim but keeps the front rim in front", () => {
    const vessel = PHOTO_VESSELS["celadon-lotus-bowl"];
    const box = foodAreaFor("celadon-lotus-bowl");
    const openingBottom = vessel.area.top + vessel.area.height;
    expect(box.top).toBeLessThan(vessel.area.top);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.top + box.height).toBeLessThan(openingBottom);
    expect(box.width).toBeLessThan(vessel.area.width);
  });

  it("reads a saved shape and falls back to circle", () => {
    const base = { plate: "nyonya-plate" as const, photoUrl: null, offsetX: 0, offsetY: 0, zoom: 1 };
    expect(resolvePlate({ id: 1, plate: { ...base, shape: "hexagon" } }).shape).toBe("hexagon");
    expect(resolvePlate({ id: 1, plate: { ...base, shape: "blob" as never } }).shape).toBe("circle");
    expect(isDishShape("scallop")).toBe(true);
  });
});

describe("photographic vessels", () => {
  it("has an image, a name and exactly one group for every vessel", () => {
    const grouped = VESSEL_GROUPS.flatMap((group) => group.ids);
    expect(grouped.sort()).toEqual([...PLATE_IDS].sort());
    for (const id of Object.keys(PHOTO_VESSELS)) {
      expect(vesselImage(id as never)).toBe(`/vessels/${id}.webp`);
      expect(existsSync(join(__dirname, "../../public/vessels", `${id}.webp`))).toBe(true);
      expect(PLATE_NAMES[id as never]).toBeTruthy();
    }
  });
});

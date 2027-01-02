import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  clampFraming, clipPathFor, DEFAULT_FRAMING, defaultPlateFor, foodAreaFor, isDishShape, isPlateId, isSideView, resolvePlate, ROUND_PLATES,
  PHOTO_VESSELS, PLATE_IDS, PLATE_NAMES, VESSEL_GROUPS, vesselImage,
} from "./plates";

describe("plate framing", () => {
  it("never lets the photo leave the food circle", () => {
    expect(clampFraming({ offsetX: 0.4, offsetY: -0.4, zoom: 1 })).toEqual(DEFAULT_FRAMING);
    expect(clampFraming({ offsetX: 0.9, offsetY: -0.9, zoom: 2 })).toEqual({ offsetX: 0.5, offsetY: -0.5, zoom: 2 });
    expect(clampFraming({ offsetX: NaN, offsetY: 0, zoom: 99 })).toEqual({ offsetX: 0, offsetY: 0, zoom: 3 });
  });

  it("gives unstyled dishes a stable plate and rejects unknown ones", () => {
    expect(defaultPlateFor(7)).toBe(defaultPlateFor(7));
    expect(isPlateId("gold")).toBe(false);
  });

  it("drops the framing when the cover photo has changed", () => {
    const plate = { plate: "nyonya" as const, photoUrl: "a.jpg", offsetX: 0.1, offsetY: 0, zoom: 2 };
    expect(resolvePlate({ id: 1, imageUrl: "a.jpg", plate }).framing.zoom).toBe(2);
    expect(resolvePlate({ id: 1, imageUrl: "b.jpg", plate })).toEqual({ plate: "nyonya", framing: DEFAULT_FRAMING, shape: "circle" });
  });
});

describe("shapes and side views", () => {
  it("keeps the default plate of existing dishes on the original round plates", () => {
    expect(ROUND_PLATES).toEqual(["porcelain", "enamel", "nyonya", "celadon", "bluewave", "kopitiam", "claypot", "bananaleaf"]);
    for (let id = 0; id < 40; id += 1) expect(ROUND_PLATES).toContain(defaultPlateFor(id));
    expect(defaultPlateFor(10)).toBe(ROUND_PLATES[10 % 8]);
  });

  it("uses the opening for side views and the round well for plates", () => {
    expect(isSideView("rooster-bowl")).toBe(true);
    expect(isSideView("porcelain")).toBe(false);
    expect(isSideView("nyonya-plate")).toBe(false);
    expect(foodAreaFor("porcelain")).toEqual({ left: 18, top: 18, width: 64, height: 64 });
    expect(foodAreaFor("nyonya-bowl").height).toBeLessThan(foodAreaFor("nyonya-bowl").width);
    for (const id of PLATE_IDS) {
      const a = foodAreaFor(id);
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.top).toBeGreaterThanOrEqual(0);
      expect(a.left + a.width).toBeLessThanOrEqual(100);
      expect(a.top + a.height).toBeLessThanOrEqual(100);
    }
  });

  it("cuts plates to the chosen shape and side views to an ellipse", () => {
    expect(clipPathFor("porcelain", "circle")).toMatch(/^circle\(/);
    expect(clipPathFor("porcelain", "flower")).toMatch(/^polygon\(/);
    expect(clipPathFor("porcelain", null)).toBe(clipPathFor("porcelain", "circle"));
    expect(clipPathFor("celadon-lotus-bowl", "flower")).toMatch(/^ellipse\(/);
    expect(clipPathFor("cornflower-oval", "flower")).toMatch(/^ellipse\(/);
    expect(clipPathFor("nyonya-plate", "flower")).toMatch(/^polygon\(/);
  });

  it("reads a saved shape and falls back to circle", () => {
    const base = { plate: "nyonya" as const, photoUrl: null, offsetX: 0, offsetY: 0, zoom: 1 };
    expect(resolvePlate({ id: 1, plate: { ...base, shape: "hexagon" } }).shape).toBe("hexagon");
    expect(resolvePlate({ id: 1, plate: { ...base, shape: "blob" as never } }).shape).toBe("circle");
    expect(isDishShape("scallop")).toBe(true);
  });
});

describe("photographic vessels", () => {
  it("has an image, a name and a group for every photo vessel, and keeps the drawn plates", () => {
    expect(PLATE_IDS.slice(0, 8)).toEqual(ROUND_PLATES);
    const groups = VESSEL_GROUPS.flatMap((group) => group.ids);
    expect(new Set(groups).size).toBe(PLATE_IDS.length);
    for (const id of Object.keys(PHOTO_VESSELS)) {
      expect(vesselImage(id as never)).toBe(`/vessels/${id}.webp`);
      expect(existsSync(join(__dirname, "../../public/vessels", `${id}.webp`))).toBe(true);
      expect(PLATE_NAMES[id as never]).toBeTruthy();
    }
    expect(vesselImage("porcelain")).toBeNull();
  });
});

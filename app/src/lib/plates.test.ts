import { describe, expect, it } from "vitest";
import { clampFraming, DEFAULT_FRAMING, defaultPlateFor, isPlateId, resolvePlate } from "./plates";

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
    expect(resolvePlate({ id: 1, imageUrl: "b.jpg", plate })).toEqual({ plate: "nyonya", framing: DEFAULT_FRAMING });
  });
});

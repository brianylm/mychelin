import { describe, expect, it } from "vitest";
import { formatClock, joinTexts, transcriptFrom } from "./recording-sections";

describe("joinTexts", () => {
  it("drops words both sections heard", () => {
    expect(joinTexts(["add two spoons of taucheo", "spoons of taucheo then fry"])).toBe(
      "add two spoons of taucheo then fry"
    );
    expect(joinTexts(["先放两汤匙豆酱", "两汤匙豆酱然后炒香"])).toBe("先放两汤匙豆酱然后炒香");
  });
  it("starts a new line when nothing repeats, and skips silence", () => {
    expect(joinTexts(["fry garlic", "", " add rice "])).toBe("fry garlic\nadd rice");
  });
});

describe("transcriptFrom", () => {
  const sections = [
    { index: 1, status: "done" as const, text: "second" },
    { index: 0, status: "done" as const, text: "first" },
    { index: 2, status: "failed" as const, text: "" },
  ];
  it("orders finished sections and can start part-way", () => {
    expect(transcriptFrom(sections)).toBe("first\nsecond");
    expect(transcriptFrom(sections, 1)).toBe("second");
  });
});

it("formats the clock", () => {
  expect(formatClock(65)).toBe("1:05");
});

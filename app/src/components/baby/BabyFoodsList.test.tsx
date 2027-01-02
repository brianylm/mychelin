import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BabyFood } from "@/db/schema";
import { BabyFoodsList } from "./BabyFoodsList";

function food(id: number, overrides: Partial<BabyFood> = {}): BabyFood {
  return { id, babyProfileId: 1, name: `test food ${id}`, foodGroup: "other", status: "offer",
    serveNote: "test serve note", note: "", allergen: false, firstTriedAt: null,
    source: "custom", starterKey: null, sortOrder: id, createdAt: "", updatedAt: "", ...overrides };
}
const render = (foods: BabyFood[]) => renderToStaticMarkup(<BabyFoodsList foods={foods} onEdit={() => {}} onRemove={() => {}} />);

describe("BabyFoodsList", () => {
  it("keeps Never with its hint and hides all other empty sections", () => {
    const html = render([]);
    expect(html).toContain(">Never</h2>");
    expect(html).toContain("Add anything your child must never have.");
    expect(html).not.toContain(">Other</h2>");
    expect(html).not.toContain(">Not yet</h2>");
  });

  it("orders Tried, OK to try groups, Not yet, Leave out, Never and puts each row in one section", () => {
    const html = render([
      food(1, { status: "never", foodGroup: "iron" }),
      food(2, { status: "hold_back", foodGroup: "vegetable" }),
      food(3), food(4, { foodGroup: "fat" }), food(5, { foodGroup: "fruit" }),
      food(6, { foodGroup: "carb" }), food(7, { foodGroup: "vegetable" }), food(8, { foodGroup: "iron" }),
      food(9, { status: "leave_out" }), food(10, { foodGroup: "iron", firstTriedAt: "2030-01-01" }),
    ]);
    const labels = ["Tried", "OK to try · Iron-rich", "OK to try · Vegetables", "OK to try · Carbs", "OK to try · Fruit",
      "OK to try · Fats", "OK to try · Other", "Not yet", "Leave out of baby&#x27;s portion", "Never"];
    const positions = labels.map((label) => html.indexOf(`>${label}</h2>`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(html.indexOf(">test food 10</p>")).toBeLessThan(positions[1]);
    expect(html.indexOf(">test food 9</p>")).toBeGreaterThan(positions[8]);
    expect(html.indexOf(">test food 1</p>")).toBeGreaterThan(positions[9]);
    expect(html.indexOf(">test food 2</p>")).toBeGreaterThan(positions[7]);
    expect(html.match(/<li /g)).toHaveLength(10);
  });

  it("shows notes, accessible actions and introduction guidance only for untried allergens", () => {
    const html = render([food(1, { allergen: true, note: "test note A" }),
      food(2, { allergen: true, firstTriedAt: "2030-01-01" }), food(3)]);
    expect(html).toContain("test serve note");
    expect(html).toContain("test note A");
    expect(html.match(/Introduce one at a time/g)).toHaveLength(1);
    expect(html.match(/Allergen/g)).toHaveLength(2);
    expect(html).toContain('<time dateTime="2030-01-01">2030-01-01</time>');
    expect(html).toContain('aria-label="Edit test food 1"');
    expect(html).toContain('aria-label="Remove test food 1"');
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BABY_STARTER_FOODS } from "@/lib/baby-starter-foods";
import { buildBabyVersion } from "@/lib/baby-version";
import { BabyVersionPanel, splitBabyNote } from "./BabyVersionPanel";

const foods = BABY_STARTER_FOODS.map((food) => ({ ...food, firstTriedAt: null }));

describe("BabyVersionPanel", () => {
  it("splits prefixed notes and preserves plain notes", () => {
    expect(splitBabyNote("Baby: leave out X")).toEqual({ label: "Baby", text: "leave out X" });
    expect(splitBabyNote("no colon text")).toEqual({ label: null, text: "no colon text" });
  });

  it("renders swaps, step notes and serving shape", () => {
    const version = buildBabyVersion(
      [{ name: "Pork mince" }, { name: "Light soy sauce" }, { name: "Chicken stock" }],
      [{ content: "Season pork mince with light soy sauce." }, { content: "Fry the pork mince." }],
      foods,
    );
    const html = renderToStaticMarkup(<BabyVersionPanel version={version} ageMonths={7} />);
    expect(html).toContain("Cook the baby&#x27;s share separately from the start");
    expect(html).toContain("Before you start");
    expect(html).toContain("Baby:");
    expect(html).toContain("finger-length strips");
  });

  it("hides ordered steps when the recipe is not suitable", () => {
    const version = buildBabyVersion(
      [{ name: "Pork mince" }, { name: "Synthetic Never Food" }],
      [{ content: "Mix pork mince and Synthetic Never Food." }],
      [...foods, { name: "Synthetic Never Food", status: "never" as const, foodGroup: "other" }],
    );
    const html = renderToStaticMarkup(<BabyVersionPanel version={version} ageMonths={7} />);
    expect(version.mode).toBe("not_suitable");
    expect(html).not.toContain("<ol");
    expect(html).toContain("Not for the baby");
  });
});

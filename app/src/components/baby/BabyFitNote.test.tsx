import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BabyFit } from "@/lib/baby-fork";
import { BabyFitNote } from "./BabyFitNote";

const base: BabyFit = { verdict: "fork", forkBeforeStep: 1, leaveOut: [{ name: "Salt", reason: "hold_back", stepIndex: 1 }], blockers: [], ironRich: false, newAllergens: ["Test egg A"] };

describe("BabyFitNote", () => {
  it("shows detail, leave-out and allergen guidance as separate text", () => {
    const html = renderToStaticMarkup(<BabyFitNote fit={base} />);
    expect(html).toContain('data-testid="baby-fit-note"');
    expect(html).toContain("Take baby&#x27;s portion out before step 2.");
    expect(html).toContain("Leave out of baby&#x27;s portion: Salt");
    expect(html).toContain("New for baby: Test egg A.");
    expect(html).not.toContain("rounded-full");
  });
});

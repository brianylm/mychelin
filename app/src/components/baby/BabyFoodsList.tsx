import { Pencil, X } from "lucide-react";
import { IconButton } from "@/components/ui";
import type { BabyFood } from "@/db/schema";
import { BABY_FOOD_GROUPS, type BabyFoodGroup } from "@/lib/baby-starter-foods";

export const BABY_GROUP_LABELS: Record<BabyFoodGroup, string> = {
  iron: "Iron-rich", vegetable: "Vegetables", carb: "Carbs", fruit: "Fruit", fat: "Fats", other: "Other",
};

export function BabyFoodsList({ foods, onEdit, onRemove, busy = false }: {
  foods: BabyFood[]; onEdit: (food: BabyFood) => void; onRemove: (food: BabyFood) => void; busy?: boolean;
}) {
  // Tried and OK to try are both "offer"; the tried date tells them apart.
  const untried = foods.filter((food) => food.status === "offer" && !food.firstTriedAt);
  const sections = [
    { id: "tried", label: "Tried", hint: null as string | null,
      foods: foods.filter((food) => food.status === "offer" && food.firstTriedAt)
        .sort((a, b) => (b.firstTriedAt ?? "").localeCompare(a.firstTriedAt ?? "")) },
    ...BABY_FOOD_GROUPS.map((group) => ({ id: group, label: `OK to try · ${BABY_GROUP_LABELS[group]}`, hint: null as string | null,
      foods: untried.filter((food) => food.foodGroup === group) })),
    { id: "hold_back", label: "Not yet", hint: "Wait until your child is older.", foods: foods.filter((food) => food.status === "hold_back") },
    { id: "leave_out", label: "Leave out of baby's portion", hint: "Fine for the adults. Add it after the baby's portion is out.",
      foods: foods.filter((food) => food.status === "leave_out") },
    { id: "never", label: "Never", hint: null as string | null, foods: foods.filter((food) => food.status === "never") },
  ];
  return <div className="space-y-8">
    {sections.filter((section) => section.foods.length > 0 || section.id === "never").map((section) => (
      <section key={section.id} aria-labelledby={`baby-group-${section.id}`}>
        <h2 id={`baby-group-${section.id}`} className={`${section.hint ? "mb-1" : "mb-3"} text-lg font-semibold text-ui-text`}>{section.label}</h2>
        {section.hint && section.foods.length > 0 && <p className="mb-3 text-sm leading-6 text-ui-muted">{section.hint}</p>}
        {section.foods.length === 0 ? <p className="text-sm leading-6 text-ui-muted">Add anything your child must never have.</p> : (
          <ul className="space-y-4">
            {section.foods.map((food) => <li key={food.id} className="flex items-start gap-1 border-b border-ui-border pb-4 last:border-0 last:pb-0">
              <div className="min-w-0 flex-1 break-words pt-2">
                <p className="font-medium text-ui-text">{food.name}</p>
                {food.serveNote && <p className="mt-1 text-sm leading-6 text-ui-muted">{food.serveNote}</p>}
                {food.note && <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ui-text">{food.note}</p>}
                {food.allergen && <p className="mt-1 text-sm text-ui-text">Allergen{food.firstTriedAt === null && " · Introduce one at a time"}</p>}
                {food.firstTriedAt && <p className="mt-1 text-sm text-ui-muted">First tried <time dateTime={food.firstTriedAt}>{food.firstTriedAt}</time></p>}
              </div>
              <IconButton aria-label={`Edit ${food.name}`} disabled={busy} onClick={() => onEdit(food)}><Pencil className="h-4 w-4" aria-hidden="true" /></IconButton>
              <IconButton aria-label={`Remove ${food.name}`} disabled={busy} onClick={() => onRemove(food)}><X className="h-4 w-4" aria-hidden="true" /></IconButton>
            </li>)}
          </ul>
        )}
      </section>
    ))}
  </div>;
}

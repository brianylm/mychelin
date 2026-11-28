# Work Packet Draft — Baby foods list (cook for a baby and the adults in one session)

Status: decisions locked with B on 2026-11-12. In implementation.
Owner: Claude + B
Updated: 2026-11-12 SGT
Base: `release-2026-11-06` (962db14). Branch: `claude/baby-foods`.

## Goal

A parent cooks one session. A small unsalted portion leaves the pot for the baby. The same pot then becomes the adults' meal.

This packet covers the first slice only: an **editable baby foods list** in the Mychelin UI. Later slices read this list (see "Later slices").

## Privacy rules (blocking)

This repository is public, and any user can sign up.

1. No real child's name, age, health condition or restriction appears in code, seed data, tests, fixtures, screenshots, commit messages or docs.
2. The starter list is generic weaning guidance. It contains no medical condition and no condition-specific item.
3. The app offers no health-condition presets and no condition defaults. A child's medical restrictions are **user data**: the parent adds them as their own "Never" items.
4. The feature is opt-in and off for every account. A user who never turns it on sees one neutral row in Profile and nothing else.
5. Store the minimum: birth month (to show the age stage) and the food list. No child name, no photo, no gender.
6. Test fixtures use invented items (for example "test food A").

## User flow

1. **Profile → "Cooking for a baby"**: a row with a switch, off by default. Copy: "Plan baby-friendly portions from the meals you already cook."
2. Turning it on asks one question: the baby's birth month. Then it creates the list from the starter list.
3. A **Baby foods** view opens from that Profile row (no new nav tab in this slice).
4. The view shows the list in groups: Iron-rich, Vegetables, Carbs, Fruit, Fats, Other, Hold back, Never.
5. Each item has: name, group, how to serve, status, optional note, optional "first tried" date.
6. Actions: add item, edit item, delete item, change status, "Restore starter items" (adds missing starter items; never overwrites an edited item).
7. Turning the feature off hides the view and keeps the data. "Delete baby data" removes the profile and list.
8. One line of fixed copy under the title: "General guidance, not medical advice. Follow your doctor's advice for your child."

### Status values

| Status | Meaning |
|---|---|
| `offer` | Good to serve now |
| `hold_back` | Not yet (for example until 12 months) |
| `never` | Never serve to this child (the parent's own rule) |

## Starter list (generic)

Copied into the user's list at opt-in. Edits belong to the user from then on.

| Group | Items | How to serve |
|---|---|---|
| Iron-rich | Pork mince, chicken thigh, beef, egg, salmon, threadfin, cod, tofu | Soft patty or shreds; egg fully cooked in strips; fish flaked, bones checked |
| Vegetables | Pumpkin, sweet potato, carrot, broccoli, cauliflower, zucchini, tomato, chye sim, napa cabbage | Steamed or roasted soft; tomato skinned; leaves finely chopped |
| Carbs | Thick porridge, soft rice balls, potato, pasta, toast fingers | Porridge on a preloaded spoon |
| Fruit | Banana, avocado, papaya, steamed pear, mango | Spears |
| Fats | Avocado, cooking oil, thin smear of peanut butter | Add to vegetables and porridge |
| Hold back (until 12 months) | Salt, soy sauce, oyster sauce, fish sauce, stock cubes, MSG, sugar, honey, chilli, cooking wine, whole nuts, whole round foods, runny egg, century egg, processed meat, fish paste | — |

Common allergens (egg, fish, soy, wheat, peanut, sesame, shellfish) carry an `allergen` mark. The view shows "introduce one at a time" beside untried allergens.

## Data model

Two new tables. Follow the migration + `ensure-schema.ts` pattern used by `0033_recipe_dish_types.sql`.

- `baby_profiles`: `id`, `user_id` (owner, cascade), `household_id` (nullable, cascade), `birth_month` (`YYYY-MM`), `enabled` (boolean), `created_at`, `updated_at`. One profile per owner in this slice.
- `baby_foods`: `id`, `baby_profile_id` (cascade), `name`, `food_group`, `serve_note`, `status`, `note`, `allergen` (boolean), `first_tried_at` (nullable), `source` (`starter` | `custom`), `starter_key` (nullable, for "Restore starter items"), `sort_order`, `created_at`, `updated_at`.

Access: the owner, plus members of the owner's household (both parents edit one list). Reuse the household access helpers in `app/src/lib/households.ts`.

## API

- `GET/POST/PATCH/DELETE /api/baby` — profile (opt in, birth month, enable/disable, delete all).
- `GET/POST /api/baby/foods` — list, add.
- `PATCH/DELETE /api/baby/foods/[id]` — edit, remove.
- `POST /api/baby/foods/restore-starter`.

Every route checks the session and the owner/household access. Every route returns 404 when `BABY_FOODS_ENABLED` is false.

## Slices and routing

| # | Subtask | Worker | Validation |
|---|---|---|---|
| S1 | Schema, migration, ensure-schema, starter constant (`app/src/lib/baby-starter-foods.ts`), API routes, unit tests | Strong worker (schema, access control) | `scripts/verify.sh fast` |
| S2 | Baby foods view: grouped list, add/edit/delete, status change. Copy the inventory view pattern | Flash worker | `scripts/verify.sh fast` |
| S3 | Profile opt-in row, birth-month step, feature flag, FEATURES.md entry, e2e spec, verify-screens fixture | Flash worker | `scripts/verify.sh ui` |

Re-apply the new DDL to the `mychelin-e2e` database before running e2e.

## Acceptance criteria

1. A new account sees only the Profile row. No baby content appears anywhere else.
2. Opting in creates exactly the starter list above. No item or text refers to a health condition.
3. A user can add, edit, delete and re-status any item, and the change survives a reload.
4. A second household member sees and edits the same list. A non-member gets 404.
5. "Restore starter items" adds missing starter items and leaves edited items unchanged.
6. "Delete baby data" removes the profile and every food row.
7. With `BABY_FOODS_ENABLED = false`, the Profile row disappears and every `/api/baby` route returns 404.
8. A repository search finds no real child's details (rule 1).

## Release

Preview first. Production only after B accepts. The migration is additive (two new tables), so rollback is the feature flag.

After production release, the parent enters the child's own "Never" items in the UI. That data lives in the database only.

## Later slices (not in this packet)

- **Fork marker**: on the cooking card and in Cook with me, show "Take out baby's portion now" before the first step that uses a `hold_back` or `never` item. Unknown seasonings count as hold back.
- **Recipe fit**: tag each recipe as fits / fork / reorder / not suitable, from the list.
- **Planner**: prefer recipes that fit, check for iron-rich items, track allergen introductions.

## Locked decisions (B, 2026-11-12)

1. The starter list above is accepted.
2. The opt-in row is visible to every user.
3. Entry point is the Profile row only. Iterate from there.
4. The list must be editable in the UI.

## v1 assumptions

- One baby profile per owner.
- Flag `BABY_FOODS_ENABLED` ships `true`.
- No analytics events on food names.

# Recipe history clean-up

Status: locked with B on 2027-01-01 ("I agree, proceed"). Built on branch `claude/recipe-history`.

## Product intent
Promote, set definitive version, attempt + version and fork confused even the person who built them. The recipe should read as one thing that gets better: **the recipe is what you cook; cooks are notes; changes go into the recipe; old ones go to History.**

Root cause found while building: versions were a parallel copy. Promote and "Set as definitive" only moved `recipes.active_version_id`; the recipe screen reads the ingredient and step rows, so nothing the cook saw ever changed.

## Target user
Moved-out home cook improving a family recipe over repeated cooks. Secondary: a family member who copies a shared recipe.

## Locked decisions
1. No "saved version that is not the recipe". Every kept change becomes the current recipe. (B agreed.)
2. The list is called **History**.
3. AI Refinement stays as **Suggest tweaks**, and it saves to Try next time, never straight into the recipe. (v1 assumption, B agreed with the proposal.)
4. The closeness rating stays, renamed **How close to home?**, and is optional. (v1 assumption.)

## Vocabulary
| Old | New |
|---|---|
| Definitive / active version | The recipe on screen (no label needed); "Current recipe" in History |
| Attempt, Log cook | Cook, **I cooked this**, Cooking log |
| Next try / Next time / Promote next try | **Try next time** → **Keep this change** / **Drop it** |
| Promote to version (attempt) | **Make this the recipe** (only when amounts were changed) |
| Versions, Save version, Ancestor, vN | **History**, entries named by date + reason |
| Set as definitive | **Restore** |
| Attempt only / Attempt + version | removed |
| Fork, Fork Recipe, "Recipe #123" | **Make my own copy**, "Copied from <title>" |
| AI Refinement, Refine with AI | **Suggest tweaks** |

## v1 scope
- Server: `lib/recipe-history.ts` `applyToRecipe` (save current recipe to History if missing, rewrite rows in a transaction, point active_version_id at the new entry) and `recordCurrentRecipe`. next-try/promote, attempts/promote, versions/<id>/rollback and versions POST `setActive` all use it. New POST `history/snapshot`.
- UI: History list, Try next time panel, Cooking log, two-step I cooked this, Suggest tweaks from a cook, Cook with me "The change worked. Keep it in the recipe.", copy button and badge, changelog entry.

## Non-goals
- No schema change and no data migration. Old versions that were never "definitive" simply appear in History.
- Autosaves do not create History entries; leaving edit mode does.
- Cook with me still cooks the current recipe's steps; the Try next time changes show as a banner.

## Definition of done
- Keep this change, Restore and Make this the recipe change the ingredient and step rows, and the replaced recipe is always in History.
- No user-facing "promote", "definitive", "version", "attempt" or "fork" wording in the recipe flow.
- Unit, route and phone e2e tests pass; verify ui passes.

## Smoke test
Create a recipe with 500 g pork belly → save a Try next time with 600 g → open the recipe → Keep this change → recipe shows 600 g → History → older entry → Restore → 500 g.

## Trap checks
- Replacing instruction rows sets `meal_station_assignments.instruction_id` to NULL (existing FK rule).
- Permissions: every route keeps canUserAccessRecipe + canUserEditRecipe.
- The one-time pilot feedback prompt still opens after the first kept change.

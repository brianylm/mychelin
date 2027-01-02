# Mychelin Memory

This is the repo-local project memory for Mychelin. Keep it current, concise, and aligned with `AGENTS.md`, `README.md`, `ROADMAP.md`, `MYCHELIN.md`, and `DEPLOYMENT.md`.

## Current Product Thesis

Mychelin helps people who have moved out of their family home learn to cook the food they grew up with consistently and confidently.

The app should reduce the mental load of homecooking: know what to cook, know what to buy, cook with guidance, and improve the recipe over time. The ideal long-term outcome is that the user homecooks much more than they would have without Mychelin because they trust they can cook consistently and well.

Primary user: a moved-out homecook starting a new nest who wants the same quality, nutritious family meals they used to have at home.

Secondary user: an older family cook who wants to store recipes and share them with loved ones. This matters, but should not override the moved-out learner workflow.

## Functional Spine

Priority order:

1. Meal planning
2. Shopping list
3. Cook-with-me cooking session
4. Fridge/inventory

The core loop is:

1. Capture or create the family recipe.
2. Plan when to cook it.
3. Generate what to buy.
4. Cook with guided steps, timers, and large readable controls.
5. Capture what changed during the session.
6. Review whether the attempt was better or closer to home.
7. Promote useful notes into recipe versions so the dish becomes more reliable over time.

Versioning/forking is a core retention mechanism. A recipe should improve incrementally through repeated cooking, not remain static after first capture.

## Cook-With-Me Direction

Cook-with-me should feel like the app is sitting with the user while they cook. Prioritize:

- large next-step text
- obvious next/back controls
- timers tied to steps
- minimal clutter
- reliable state saving
- a clear "I changed something" CTA during the session
- an end-of-session review for what worked, what changed, and whether the result was closer to home

Changes to capture during cooking include substitutions, timing changes, quantity tweaks, technique notes, sensory cues, and mistakes to avoid next time.

## Deployment And Repo Facts

Production is intentionally a two-level repo:

- Repo/deploy wrapper: `/home/cluser/projects/mychelin`
- Production app code: `/home/cluser/projects/mychelin/app`
- Live site: `https://mychelin-sg.vercel.app`
- Correct Vercel project: `mychelin`
- Correct Vercel project ID: `prj_keoeCPZKShPgjPWLR5gpWxWIlfCt`
- Vercel Root Directory: `app`

Deploy production from the repo root only:

```bash
cd /home/cluser/projects/mychelin
vercel --prod
```

Do not deploy from `app/`; that can target the wrong Vercel project/site.

Run app checks from `app/`:

```bash
cd /home/cluser/projects/mychelin/app
npm run lint
npm run build
```

## Runtime And Architecture Notes

- New API routes should use Edge runtime: `export const runtime = "edge"` and `export const preferredRegion = "hnd1"`.
- Node.js serverless POST routes are known to hang on this Vercel project.
- DB access in routes should use `@/db`, which wraps `@libsql/client/web` and lazy initialization.
- Auth uses the `mychelin_token` JWT cookie, `jose`, bcrypt, and a 30-day expiry.
- Recipe access should flow through `app/src/lib/recipe-access.ts` where possible.
- Active schema is `app/src/db/schema.ts`.
- Active migrations are under `app/drizzle/`.
- Root `drizzle/`, root app files, and archived code are historical unless re-verified.

## Memory Reconciliation Notes

These sources were reviewed on 2026-06-03:

- `/home/cluser/projects/mychelin/MEMORY.md`
- `/home/cluser/.openclaw/workspace/memory/projects/mychelin.md`
- `/home/cluser/.openclaw/workspace/memory/projects/mychelin-kanban.md`
- `/home/cluser/second-brain-vault/20-notes/projects/mychelin/current-state.md`

Reconciled decisions:

- Repo-local `MEMORY.md` is now the canonical memory file for agents working in this repo.
- `AGENTS.md` is the durable instruction file and should stay concise.
- External memory files can be useful context but may lag behind repo truth.
- Product description should be family homecooking support for moved-out users, not "restaurant guide app".
- Feature priority is meal planning, shopping list, cook-with-me, then fridge/inventory.
- Wild-card recommendation ideas remain backlog/supporting ideas, not current product spine.

Known stale or conflicting external notes:

- OpenClaw project memory says "Restaurant guide app with family recipe sharing". Treat this as stale.
- OpenClaw kanban lists Kitchen Immune System and Last-Mile Grocery Optimizer as Now/Next. Treat those as backlog unless the user reprioritizes them.
- Some notes mention `mychelin-1/` or stale migration paths. Current production app path is `app/`.
- Some old migration docs/scripts may still point to `mychelin-1/`; verify before using.
- "Turso migration pending" requires fresh verification before being treated as active.
- Landing-page tightening notes are useful historical UX context, but current landing/product direction may supersede them.

## Current Risk Register

- Deployment confusion is the recurring operational failure mode: root deploy wrapper vs `app/` source directory.
- Multi-user isolation needs scrutiny beyond recipes. Known areas to review include meal plans, shopping list, inventory, ingredient catalog, and sharing permissions.
- There are currently no first-party automated tests; use lint/build plus targeted API/UI smoke tests.
- Migrations are not guaranteed to auto-run on deploy.
- Avoid asking the user to inspect Turso manually; agents should handle DB inspection/cleanup/migration verification when credentials are available.

## Session Log

### 2026-06-08 - Production deploy for live conversation helper

Changed/decided:

- Deployed commit `8e05b7a Add live conversation helper` to production after preview auth was not usable for user testing.
- Production alias updated: `https://mychelin-sg.vercel.app`.
- Verified the new `/api/capture/conversation-assist` route exists in the production build and rejects unauthenticated requests.

Checks:

- `git status --short` was clean before deploy.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production landing page returned HTTP 200.
- Production unauthenticated `POST /api/capture/conversation-assist` returned `Unauthorized`.
- Production smoke passed with a throwaway user: signup 201, auth me 200, recipe create 201, ingredient create 201, instruction create 201, recipe fetch 200, recipe delete 200, login 200.
- Throwaway production smoke user was deleted from Turso; remaining count 0.

Follow-ups:

- User should test live conversation capture on production with microphone permissions and real mixed-language audio.
- Next technical step remains true streamed captions/translation if near-live chunked assistance is not fast enough.

### 2026-06-08 - Live recipe conversation helper implementation

Changed/decided:

- Added a new Edge API route for conversation assistance that turns recent transcript messages into a translated gist, suggested learner questions, missing recipe cues, and uncertain terms.
- Updated the conversation capture modal from passive recording copy to live facilitation: sticky helper panel, gist, question chips, missing cues, uncertain terms, and copied-question feedback.
- Updated downstream copy across landing page, onboarding, sidebar, mobile create flow, recipe empty-state CTA, sharing signup nudge, metadata, and in-app changelog to reflect live conversation assistance.
- Added usage analytics event support for `conversation_assist_completed`.

Files touched:

- `app/src/app/api/capture/conversation-assist/route.ts`
- `app/src/components/capture/ConversationCapture.tsx`
- `app/src/components/LandingPage.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/components/layout/sidebar/SidebarToolbar.tsx`
- `app/src/components/onboarding/OnboardingFlow.tsx`
- `app/src/components/recipes/RecipeView.tsx`
- `app/src/components/sharing/SignupNudge.tsx`
- `app/src/app/layout.tsx`
- `app/src/app/preview/layout.tsx`
- `app/src/lib/changelog.ts`
- `app/src/lib/usage-events.ts`
- `MEMORY.md`

Checks:

- Focused ESLint passed on touched app files with existing image/font warnings only.
- `git diff --check` passed.
- `npm run build` passed from `app/`.

Follow-ups:

- Build the next Realtime layer with streamed captions/translation when latency becomes the blocker; current implementation is near-live chunked assistance.
- Add transcript review persistence if raw transcript, translated transcript, accepted questions, and final extraction need to become separate durable artifacts.
- Test with pilot audio clips across mixed English/Mandarin/Cantonese/Hokkien/Teochew and background kitchen noise.

### 2026-06-08 - Reprioritized pilot operations and realtime conversation facilitation

Changed/decided:

- Reordered the pilot roadmap so pilot operations sit above training/tutorial work.
- Elevated realtime translation/conversation facilitation from a deferred capability to a near-term core product requirement for family recipe conversations.
- Clarified that record-conversation should actively help the learner ask follow-up questions while preserving raw transcript, translated transcript, AI-suggested questions, accepted answers, and final recipe extraction as separable artifacts.

Files touched:

- `ROADMAP.md`
- `MEMORY.md`

Checks:

- `git diff --check` passed for the docs-only roadmap update.

Follow-ups:

- Design the record-conversation MVP as a facilitator: live captions/translation where possible, suggested questions, consent, transcript review, and graceful degradation for dialect or latency uncertainty.
- Keep older family cooks out of high-friction UI; optimize the active screen for the learner who is asking questions and capturing the recipe.

### 2026-06-08 - Pilot training roadmap and conversation-capture direction

Changed/decided:

- Added pilot training/tutorial items to `ROADMAP.md`: first-recipe guided mission, sample recipe sandbox, contextual coach tips, replayable Learn Mychelin under Profile, and pilot training scripts.
- Kept record-conversation direction as OpenAI speech-to-text first pass with Gemini fallback for dialect-heavy or diarization-sensitive cases.
- Recommendation for pilot MVP: harden the current near-live conversation capture and transcript review flow before building full realtime translation.

Files touched:

- `ROADMAP.md`
- `MEMORY.md`

Checks:

- `git diff --check` passed for the docs-only roadmap update.

Follow-ups:

- Add consent and transcript-review UX before extracting/saving a recipe from recorded conversation.
- Build a small pilot audio test set across English, Mandarin, Cantonese, Hokkien/Teochew where available, mixed speech, background noise, and two-speaker family conversations.
- Compare OpenAI diarized transcription against the Gemini fallback using transcript accuracy, speaker separation, dialect term preservation, latency, and extraction quality.

### 2026-06-03 - Consolidated agent guidance and memory

Changed/decided:

- Created root `AGENTS.md` as the automatic Codex project instruction file.
- Confirmed Codex automatically loads `AGENTS.md` at session/run start from the repo root down to the current directory.
- Reframed Mychelin around moved-out homecooks learning to cook family meals consistently and well.
- Set near-term priority order: meal planning, shopping list, cook-with-me, fridge/inventory.
- Clarified cook-with-me and versioning as the core retention loop.
- Reconciled external OpenClaw and Second Brain notes into this repo-local `MEMORY.md`.
- Added a GitHub PR template with a project-memory checkbox to nudge future updates.

Files touched:

- `AGENTS.md`
- `MEMORY.md`
- `.github/pull_request_template.md`

Checks:

- `git diff --check` passed after the `AGENTS.md`, `MEMORY.md`, and PR template updates.

Follow-ups:

- Consider updating or archiving stale external memory files if they continue to mislead future agents.
- Freshly verify any claimed pending Turso migration before acting on it.

### 2026-06-03 - User-scoped planning and cook-with-me MVP

Changed/decided:

- Added `user_id` ownership to `meal_plans` and `inventory` in the Drizzle schema.
- Added migration `app/drizzle/0017_user_scoped_planning.sql` to add and backfill those ownership columns.
- Added lazy schema guard `ensurePlanningOwnershipColumns()` so routes do not break before the migration is manually applied.
- Updated meal plan, inventory, and shopping-list APIs to require auth and scope reads/writes to the current user.
- Added `CookWithMeSession`, a full-screen guided cooking MVP with large step text, next/back controls, per-step timers, an "I changed something" note path, and end-of-session closeness review.
- Added a recipe-detail entry point: primary "Cook with me" and secondary "Log version" for the older adjustment modal.

Files touched:

- `app/src/db/schema.ts`
- `app/src/db/ensure-schema.ts`
- `app/drizzle/0017_user_scoped_planning.sql`
- `app/src/app/api/meal-plans/route.ts`
- `app/src/app/api/meal-plans/[id]/route.ts`
- `app/src/app/api/inventory/route.ts`
- `app/src/app/api/inventory/[id]/route.ts`
- `app/src/app/api/shopping-list/route.ts`
- `app/src/components/recipes/RecipeView.tsx`
- `app/src/components/recipes/CookWithMeSession.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `git diff --check` passed.
- Targeted ESLint on touched app files passed with 0 errors and existing `<img>` warnings in `RecipeView`.
- Full `npm run lint` remains blocked by pre-existing repository lint errors outside this change.
- `npm run build` passed from `app/`.

Follow-ups:

- Smoke-test the authenticated planning/shopping/inventory APIs with real cookies once a dev or production session is available.
- Consider adding persistent cooking-session records later; the current MVP saves session notes through recipe versions.
- Decide whether completed planned meals should launch cook-with-me directly and then be marked cooked.

### 2026-06-03 - VPS testing and preview deployment convention

Changed/decided:

- Added to `AGENTS.md` that this workspace usually runs on a VPS, so `localhost` URLs are agent-only and not directly visible to the user.
- Created a public Vercel Preview deployment for user testing without replacing production.
- Confirmed the preview URL responds with `HTTP 200`.

Files touched:

- `AGENTS.md`
- `MEMORY.md`

Checks:

- `npx vercel --yes` from the repo root completed successfully.
- `curl -I https://mychelin-ls39hc832-brianylms-projects.vercel.app` returned `HTTP/2 200`.

Follow-ups:

- For future UI work, prefer Vercel Preview URLs over VPS-local dev URLs when the user needs to inspect changes.
- Consider creating a stable staging alias or separate staging Vercel project plus staging Turso database if previews become part of the normal acceptance flow.


### 2026-06-03 - Production-parallel preview handoff rule

Changed/decided:

- Updated `AGENTS.md` so future user-facing changes should get a production-parallel Vercel Preview deployment from the repo root after checks pass.
- Clarified that final handoffs should include the preview URL for user testing, or explain why deployment was skipped or blocked.
- Clarified that preview deployments are persistent snapshots for acceptance testing, not production promotions and not auto-following the live production alias.

Files touched:

- `AGENTS.md`
- `MEMORY.md`

Checks:

- `git diff --check` passed for this documentation-only update.

Follow-ups:

- Consider adding a stable staging alias or separate staging project/database if production-parallel previews become a regular release gate.

### 2026-06-03 - Auth login recovery hardening

Changed/decided:

- Verified production auth with a throwaway account: signup, cookie-backed `/api/auth/me`, logout, password login, and post-login `/api/auth/me` all returned success.
- Cleaned up the throwaway production auth user afterward.
- Hardened login/signup email handling by trimming email on the client and trimming/lowercasing on the server before lookup or insert.
- Updated password-reset navigation so invalid/successful reset flows return users to `/login` instead of the unauthenticated landing page.
- Added a visible landing-page `Log in` link for existing users.
- Created Vercel Preview `https://mychelin-bz1i7wjz5-brianylms-projects.vercel.app`; page responds, but auth APIs return 500 because Vercel `JWT_SECRET` is configured for Production only, not Preview. Attempts to add an all-preview secret through non-interactive Vercel CLI were blocked by a `git_branch_required` response, and branch-scoping to `main` is refused because `main` is the production branch.

Files touched:

- `app/src/context/AuthContext.tsx`
- `app/src/app/api/auth/login/route.ts`
- `app/src/app/api/auth/signup/route.ts`
- `app/src/app/reset-password/page.tsx`
- `app/src/components/LandingPage.tsx`
- `MEMORY.md`

Checks:

- `git diff --check` passed.
- `npx tsc --noEmit` passed from `app/`.
- Targeted ESLint on touched auth/UI files passed with 0 errors and existing `<img>` warnings.
- `npm run build` passed from `app/`.
- Production auth smoke test passed and throwaway user cleanup returned `remaining=0`.
- Preview `/login` returned HTTP 200, but preview auth smoke test failed as expected until `JWT_SECRET` is added to Preview.

Follow-ups:

- Add `JWT_SECRET` to Vercel Preview environment so production-parallel preview auth smoke tests can run.
- If the user remains locked out on production, inspect the specific account email/rate-limit state with consent; production auth infrastructure itself is currently healthy.

### 2026-06-03 - Reset email flow brand copy alignment

Changed/decided:

- Updated the password-reset email template from the old tan/orange treatment to the current warm canvas, dark primary button, and burgundy link accent.
- Replaced the stale email footer phrase `Preserving family recipes` with `Cook like home, even in your new home.`
- Restyled the reset-password page to match the current auth screen: warm background, Mychelin icon, logo wordmark, rounded translucent panel, burgundy focus states, and dark primary buttons.
- Replaced stale visible product positioning in app metadata, landing footer, shared-page footer, and recipe empty-state copy.
- Fixed touched shared-page homepage anchors to use `next/link` so targeted lint has no errors.
- Created Vercel Preview `https://mychelin-1wdy1x07w-brianylms-projects.vercel.app`; `/reset-password?token=preview-style-check` and `/login` both returned HTTP 200.

Files touched:

- `app/src/lib/email.ts`
- `app/src/app/reset-password/page.tsx`
- `app/src/app/layout.tsx`
- `app/src/components/LandingPage.tsx`
- `app/src/app/shared/[token]/page.tsx`
- `app/src/components/recipes/RecipeView.tsx`
- `MEMORY.md`

Checks:

- `git diff --check` passed.
- `npx tsc --noEmit` passed from `app/`.
- Targeted ESLint on touched files passed with 0 errors and existing `<img>`/unused warnings.
- `npm run build` passed from `app/`.
- Preview route smoke checks returned HTTP 200 for reset and login pages.

Follow-ups:

- Preview auth APIs still require `JWT_SECRET` in the Vercel Preview environment before full reset-email request/submit smoke tests can run on preview.

### 2026-06-03 - Tomorrow reset-flow investigation note

Changed/decided:

- The user asked to continue tomorrow on the production password reset/login issue.
- Clarified that missing `JWT_SECRET` explains Preview auth failures only; it is not confirmed as the cause of the user being unable to reset or log into Production.
- Next investigation should focus on the live production reset flow: email delivery, reset token validity/expiry/used state, rate limits, whether the reset POST updates the intended user row, and login behavior immediately after reset.

Files touched:

- `MEMORY.md`
- `AGENTS.md`

Checks:

- Pending: documentation whitespace check after this note.

Follow-ups:

- Tomorrow, inspect the specific account/reset path with user consent and synthetic-safe handling. Do not ask the user to inspect Turso manually.
- If the user asks "what's next", consult `AGENTS.md` and `MEMORY.md` before answering.

### 2026-06-04 - Production reset/login investigation

Changed/decided:

- Inspected production auth/reset DB state with masked account output only.
- Confirmed production auth tables exist and recent June 3 reset tokens for user id `1` were created and marked used.
- Confirmed auth rate-limit rows related to the June 3 attempts were expired by June 4, so current lockout is unlikely to be the DB rate limiter.
- Confirmed live production deployment is still the June 1 deployment, so the June 3 local login/signup email-trimming and reset-navigation hardening is not live yet.
- Ran a synthetic production reset/login smoke test by creating a throwaway user, inserting a known reset token hash, calling live reset validation, calling live reset POST, logging in, checking `/api/auth/me`, and deleting the throwaway user. The full path passed and cleanup returned `remaining=0`.
- Diagnosis: production reset infrastructure works. For the real account, the June 3 reset token was consumed successfully; remaining login failure is most likely account/email mismatch, password mismatch after reset, stale production login input normalization, or browser/session input state rather than a broken reset endpoint.

Files touched:

- `MEMORY.md`

Checks:

- Live `GET /api/auth/reset-password?token=invalid` returned `200` with `valid:false`.
- Live synthetic forgot-password POST for a non-existent email returned generic `200`.
- Live synthetic invalid login returned `401`.
- Live synthetic reset/login smoke test passed: reset validation `200`, reset POST `200`, login `200`, auth cookie present, `/api/auth/me` `200`.

Follow-ups:

- For the real account, confirm the exact email being used in reset and login; there are multiple production accounts with similar masked prefixes.
- Deploy or preview the pending June 3 auth hardening after checks, especially server/client email trimming for login/signup and reset-page navigation back to `/login`.

### 2026-06-04 - Planned meal cook-with-me completion loop

Changed/decided:

- Added `cooked_at` to meal plans so a planned meal can be marked cooked after a cooking session.
- Added migration `app/drizzle/0018_meal_plan_cooked_at.sql` and lazy guard `ensureMealPlanCookedAtColumn()` for deployments before manual migration application.
- Updated meal-plan GET/POST/PATCH/DELETE paths to ensure the `cooked_at` column exists, and PATCH now accepts `cookedAt` for authenticated user-owned plans.
- Added planner cook buttons for uncooked planned meals and a cooked state indicator for completed planned meals.
- Wired planner cook actions through `RecipeWorkspace` to fetch the full recipe, open `CookWithMeSession`, save the session version, then PATCH the meal plan as cooked.
- Updated `CookWithMeSession` so completion callbacks can be awaited before closing.

Files touched:

- `app/src/db/schema.ts`
- `app/src/db/ensure-schema.ts`
- `app/drizzle/0018_meal_plan_cooked_at.sql`
- `app/src/app/api/meal-plans/route.ts`
- `app/src/app/api/meal-plans/[id]/route.ts`
- `app/src/components/planner/MealPlanView.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/components/recipes/CookWithMeSession.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `npm run build` passed from `app/`.
- `git diff --check` passed.
- Targeted ESLint passed with 0 errors; it still reports pre-existing unused planner helpers in `MealPlanView.tsx`.

Follow-ups:

- Preview auth remains unavailable until Vercel Preview has `JWT_SECRET`; production auth is healthy.
- Apply or rely on lazy application of migrations `0017_user_scoped_planning.sql` and `0018_meal_plan_cooked_at.sql` before/at deploy.

### 2026-06-04 - Recipe-list cook-with-me entry points

Changed/decided:

- Added direct `Cook with me` entry points outside meal planning so users can cook from the recipe collection without creating a meal plan first.
- `RecipeWorkspace` now has a generic cook-session launcher used by recipe list/card actions and by planned meals. Planned meals still mark `cooked_at` after save; regular recipe-list sessions only save the cooking session/version.
- Added a compact chef-hat cook action to non-draft recipes in the sidebar list.
- Added full-width `Cook with me` actions to recipe cards in the main recipe grid and book recipe grid.
- Kept the existing recipe-detail `Cook with me` button intact.

Files touched:

- `app/src/components/RecipeWorkspace.tsx`
- `app/src/components/recipes/RecipeView.tsx`
- `app/src/components/layout/RecipeSidebar.tsx`
- `app/src/components/layout/sidebar/RecipeListItem.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `npm run build` passed from `app/`.
- `git diff --check` passed.
- Targeted ESLint passed with 0 errors and existing `<img>` warnings.

Follow-ups:

- When preview auth is available, smoke-test sidebar, recipe-grid, book-grid, recipe-detail, and planned-meal cook session entry points in a browser.

### 2026-06-04 - App-wide dark action button contrast

Changed/decided:

- Added global CSS safeguards so Radix solid buttons and custom dark Mychelin action buttons using `bg-[#17131f]`, `bg-[#800020]`, `bg-[#800020]/50`, or `hover:bg-[#800020]` render with light contrast text/icons.
- This targets the recurring unreadable dark burgundy/black text issue at the app theme layer instead of patching individual buttons one at a time.

Files touched:

- `app/src/app/globals.css`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `npm run build` passed from `app/`.
- `git diff --check` passed.
- Targeted ESLint passed with 0 errors and existing warnings only.

Follow-ups:

- Production deployed at `https://mychelin-pkcltdmal-brianylms-projects.vercel.app` and aliased to `https://mychelin-sg.vercel.app`.
- Live smoke checks passed: home `200`, login `200`, reset invalid-token endpoint `200`, synthetic signup/me/recipe create/recipe fetch/meal-plan create/meal-plan cookedAt patch/recipe delete all succeeded, cleanup returned `remaining=0`.
- Deployed CSS contains the app-wide contrast rule. Headless browser computed-style check was skipped because Playwright is not installed in the app package.


### 2026-06-04 - Meal planner day planning and recipe recency search

Changed/decided:

- Month-view date clicks now open an in-place day planner instead of switching the whole planner to week view.
- The add-meal dialog now fetches planner-enriched recipes and supports search across recipe title, description, cuisine/category, and ingredient names.
- Planner recipe results show cuisine/category, ingredient chips, and a last-cooked label, sorted with never/least-recently cooked recipes first to help avoid repeat meals.
- Recipe planner metadata now includes `ingredients` and `lastCookedAt` from `/api/recipes?planner=1`.
- `lastCookedAt` is derived from the latest recipe-version cooking session date and the latest planned-meal `cooked_at` timestamp for the current user.

Files touched:

- `app/src/app/api/recipes/route.ts`
- `app/src/components/planner/MealPlanView.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `npx eslint src/components/planner/MealPlanView.tsx src/app/api/recipes/route.ts` passed from `app/`.
- `npm run build` passed from `app/`.
- `git diff --check` passed.

Follow-ups:

- Production deployed at `https://mychelin-58ju2ecz8-brianylms-projects.vercel.app` and aliased to `https://mychelin-sg.vercel.app`.
- Live smoke checks passed: home `200`, login `200`, synthetic signup/me/recipe create/meal-plan create/meal-plan cookedAt patch/planner metadata fetch all succeeded, planner metadata included ingredient names and `lastCookedAt`, and cleanup returned `remaining=0`.

### 2026-06-04 - Mychelin UI system audit against Agrippa doctrine

Changed/decided:

- Confirmed the UI-system scope is Mychelin specifically, using `~/.openclaw/workspace/AGRIPPA_UI.md` as the audit rubric.
- Added a Mychelin-specific UI system audit and implementation plan at `app/UI-SYSTEM-AUDIT.md`.
- The plan treats Mychelin as a warm family-cooking product skin over shared Agrippa primitives, not a direct copy of SGDS or any government visual identity.
- Prioritized implementation phases: tokens/primitives, planner search pilot, recipe list/search reuse, capture/import including conversation capture, recipe detail/cook-with-me, then shopping/fridge/books/share.
- Explicitly included `ConversationCapture` in Phase 4 with requirements to preserve live transcript, speaker naming, extraction, draft fallback, and recovery from permission/transcription/extraction failures.

Files touched:

- `app/UI-SYSTEM-AUDIT.md`
- `MEMORY.md`

Checks:

- `git diff --check` passed for the documentation update.

### 2026-06-04 - UI system phase 1/2A primitives and planner picker pilot

Changed/decided:

- Started implementing the Mychelin UI system in reversible phases so the user can test each phase on production.
- Added semantic UI primitive tokens to `app/src/app/globals.css` for surface, text, border, action, focus, success/warning/danger/info roles.
- Added first thin UI primitives under `app/src/components/ui/`: `Button`, `Field`, `Alert`, `Panel`, `EmptyState`, `FilterBar`, and `RecipeResultRow`.
- Applied the first visible pilot to the meal planner add-meal picker: shared `FilterBar`, shared `RecipeResultRow`, shared empty states, primitive footer buttons, result count, cuisine filter counts, and visible match evidence for title/cuisine/ingredient/notes searches.

Files touched:

- `app/src/app/globals.css`
- `app/src/components/ui/Button.tsx`
- `app/src/components/ui/Field.tsx`
- `app/src/components/ui/Alert.tsx`
- `app/src/components/ui/Panel.tsx`
- `app/src/components/ui/EmptyState.tsx`
- `app/src/components/ui/FilterBar.tsx`
- `app/src/components/ui/RecipeResultRow.tsx`
- `app/src/components/ui/index.ts`
- `app/src/components/planner/MealPlanView.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `npx eslint src/components/planner/MealPlanView.tsx src/components/ui/Button.tsx src/components/ui/Field.tsx src/components/ui/Alert.tsx src/components/ui/Panel.tsx src/components/ui/EmptyState.tsx src/components/ui/FilterBar.tsx src/components/ui/RecipeResultRow.tsx` passed from `app/`.
- `npm run build` passed from `app/`.
- `git diff --check` passed.

Deployment/smoke:

- Production deployed at `https://mychelin-by44p5onm-brianylms-projects.vercel.app` and aliased to `https://mychelin-sg.vercel.app`.
- Live smoke checks passed: home `200`, login `200`, synthetic signup/recipe create/meal-plan create/planner metadata fetch succeeded, planner metadata included ingredient names, and cleanup returned `remaining=0`.

Follow-ups:

- User should test the live planner picker on `https://mychelin-sg.vercel.app`: month date modal, Add meal, search by ingredient/cuisine/title/notes, filter chips, selecting a result, and adding the meal.
- If accepted, next phase should reuse `FilterBar` and `RecipeResultRow` in recipe sidebar/search surfaces.

### 2026-06-04 - Cook-with-me attempts and photo workflow notes

Changed/decided:

- User reviewed the cook-with-me flow and wants the end of a session to ask `How would you rate this dish?` with half-star ratings.
- User does not want every cook session to automatically create a recipe version. Preferred model: cook sessions become `attempts`; attempts can later be promoted to version 2 or another definitive recipe version.
- Recipe versions should support an active/definitive version concept so the user can choose the active version of a recipe.
- Cook-with-me steps need smarter step crawling/splitting so multiple logical actions are not clogged into one step, especially where timers are involved.
- Recipe photos need a clearer flow: add multiple photos, then mark one photo as the cover photo.

Follow-ups:

- Design and implement attempts/rating/version promotion in a future push after the current UI-system phase.
- Include step-splitting logic in the cook-with-me redesign so timers attach to the right atomic step.
- Improve `PhotoUploadSection`/recipe page photo UX to support add photos plus cover-photo selection.

### 2026-06-04 - UI system phase 2B global recipe search primitive reuse

Changed/decided:

- Continued the phased Mychelin UI-system rollout after the planner picker pilot.
- Reused shared `FilterBar`, `RecipeResultRow`, and `EmptyState` in the full-screen global recipe search modal.
- Adjusted `RecipeResultRow` so last-cooked metadata is optional and search contexts can show a secondary label instead.
- Added optional `autoFocus` support to `FilterBar` so workflow/search dialogs can preserve autofocus behavior.
- Kept the sidebar recipe list component intact for now because it carries cook/share/delete actions; forcing the shared row there would be a larger behavioral refactor.

Files touched:

- `app/src/components/search/RecipeSearchModal.tsx`
- `app/src/components/ui/FilterBar.tsx`
- `app/src/components/ui/RecipeResultRow.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- `npx eslint src/components/search/RecipeSearchModal.tsx src/components/ui/FilterBar.tsx src/components/ui/RecipeResultRow.tsx src/components/planner/MealPlanView.tsx` passed from `app/`.
- `npm run build` passed from `app/`.
- `git diff --check` passed.

Follow-ups:

- Production deployed at `https://mychelin-llf2w8nh9-brianylms-projects.vercel.app` and aliased to `https://mychelin-sg.vercel.app`.
- Live smoke checks passed: home `200`, login `200`, synthetic signup/recipe create/global recipe search succeeded, search returned matched ingredient `sambal`, and cleanup returned `remaining=0`.
- User should test global recipe search via the header search control: empty state, search results, ingredient match evidence, Escape/close, and recipe selection.


### 2026-06-05 - Cook-with-me attempts and promotion model

Changed/decided:

- Implemented the attempt > version > active version model for cook-with-me.
- Cook-with-me completion now asks `How would you rate this dish?` and supports half-star dish ratings.
- Cook-with-me sessions now POST to `/api/recipes/[id]/attempts` instead of automatically creating `recipe_versions` rows.
- Added per-user recipe attempts with cooked date, rating, change notes, next-time notes, recipe snapshots, optional meal plan link, and promoted-version tracking.
- Added attempt promotion endpoint: an unpromoted attempt can become a new recipe version and is set as the active version by default.
- Recipe planner last-cooked metadata now includes attempts, so a cook session updates recency even if it is never promoted to a version.
- Recipe pages now show an Attempts panel under Versions & Refinement with a promote-to-active-version action.

Files touched:

- `app/src/db/schema.ts`
- `app/drizzle/0019_recipe_attempts.sql`
- `app/src/db/ensure-schema.ts`
- `app/src/app/api/recipes/route.ts`
- `app/src/app/api/recipes/[id]/attempts/route.ts`
- `app/src/app/api/recipes/[id]/attempts/[attemptId]/promote/route.ts`
- `app/src/components/recipes/CookWithMeSession.tsx`
- `app/src/components/recipes/AttemptHistory.tsx`
- `app/src/components/recipes/RecipeView.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for touched API/schema/UI files; only existing `RecipeView` `<img>` warnings remain.
- `npm run build` passed from `app/`.
- `git diff --check` passed.
- Full `npm run lint` still fails on pre-existing unrelated repo lint errors in scripts/books/versioning/UI utility files; do not treat those as introduced by this attempt model work.

Follow-ups:

- Preview deployed at `https://mychelin-fl1pyg2dt-brianylms-projects.vercel.app`, but authenticated smoke was blocked because `JWT_SECRET` is configured for Production only in Vercel.
- Production deployed and aliased to `https://mychelin-sg.vercel.app`.
- Live smoke passed: synthetic signup `201`, recipe create `201`, attempt create with `4.5` rating `201`, attempts list `200`, promotion to active version `201`, versions activeVersionId matched promoted version, planner last-cooked present, recipe cleanup `200`.
- Next design-system phase should address smarter cook step splitting and the add-photos/cover-photo workflow.


### 2026-06-05 - Attempts pagination, definitive versions, planner date rollover, and batch cooking

Changed/decided:

- Attempt history now shows a total attempt counter and keeps attempts beyond five behind a Load more control instead of silently hiding them.
- Attempt promotion language changed to `Promote to version`; promoted attempts no longer become definitive automatically.
- Version history now uses `DEFINITIVE` and `Set as definitive` language for the active version pointer.
- Meal planner date keys now use local dates instead of UTC-derived `toISOString` keys, and the planner refreshes its `today` marker every minute so a tab left open across midnight rolls over correctly.
- Cook timers now play a Web Audio alarm when a timer reaches zero; the audio context is primed from the Start button path.
- Added an initial multi-dish cook-with-me flow from the meal planner: days with multiple uncooked planned meals can launch a batch cooking session with independent dish lanes and concurrently running timers. The review step saves attempts for all dishes and marks the linked meal plans cooked.

Files touched:

- `app/src/components/recipes/AttemptHistory.tsx`
- `app/src/components/versions/VersionTimeline.tsx`
- `app/src/app/api/recipes/[id]/attempts/[attemptId]/promote/route.ts`
- `app/src/app/api/recipes/[id]/versions/[versionId]/rollback/route.ts`
- `app/src/components/planner/MealPlanView.tsx`
- `app/src/components/recipes/CookWithMeSession.tsx`
- `app/src/components/recipes/MultiCookWithMeSession.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/lib/timer-alarm.ts`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for the touched attempt, timer, planner, workspace, version, and route files.
- `npm run build` passed from `app/`.
- `git diff --check` passed.

Follow-ups:

- Production deployed and aliased to `https://mychelin-sg.vercel.app`.
- Live API smoke passed: synthetic signup, recipe create, baseline definitive version, attempt create, promote attempt to version without changing definitive version, set promoted version as definitive via version action, and recipe cleanup.
- Manual UI test still needed for attempts counter/load more, planner today rollover behavior across midnight, timer alarm sound in browser, and batch cook from a day with multiple planned meals.
- Multi-dish cooking is a first usable batch workflow; later refinement should add smarter interleaving recommendations and shared prep sequencing rather than only parallel lanes.


### 2026-06-05 - Cook flow polish: attempt/version editing, timer alarm, batch layout

Changed/decided:

- Attempt history now supports collapsing after expansion and uses `Load more attempts (5 more)` wording.
- Attempts can be edited inline for rating, attempt notes, and next-time notes; attempts can also be deleted with confirmation.
- Versions can now be edited from the version menu for version note/details and deleted when they are not definitive/ancestor versions.
- Existing definitive version protection prevents deleting the active/definitive version until another version is set definitive.
- Single and multi-dish cook-with-me close actions now show a confirmation modal before exiting unsaved sessions.
- Timer alarm triggering was moved out of React state updates into a timer state-transition effect; alarm tone is louder and uses vibration where supported.
- Multi-dish cook entry moved from day-level to meal-segment-level so `Cook together` appears within breakfast/lunch/dinner/snack only when that meal segment has multiple uncooked dishes.
- Planner no longer navigates to the recipe page when starting cook sessions from meal plan; the planner stays underneath the modal so closing returns to meal plan.
- Batch cook session now has sticky live timer chips at the top of the cooking surface so active timers remain visible without scrolling.
- Meal plan dish rows were spaced out to reduce clumping.
- Roadmap updated for Send to Calendar prep events, e.g. D-2 marinade/prep events plus D-day cook event.

Files touched:

- `app/src/app/api/recipes/[id]/attempts/[attemptId]/route.ts`
- `app/src/app/api/recipes/[id]/versions/[versionId]/route.ts`
- `app/src/components/recipes/AttemptHistory.tsx`
- `app/src/components/versions/VersionTimeline.tsx`
- `app/src/components/recipes/CookWithMeSession.tsx`
- `app/src/components/recipes/MultiCookWithMeSession.tsx`
- `app/src/components/planner/MealPlanView.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/lib/timer-alarm.ts`
- `ROADMAP.md`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for touched attempt/version/cook/planner/workspace/timer files.
- `npm run build` passed from `app/`; Turbopack compile phase was slow and completed in 15.4 minutes.
- `git diff --check` passed.

Follow-ups:

- Production deployed and aliased to `https://mychelin-sg.vercel.app`.
- Live API smoke passed: attempt rating/notes edit, attempt delete, version note/details edit, non-definitive version delete, definitive version delete blocked with `409`, and cleanup.
- Manual UI test still needed for audible timer alarm on desktop/mobile, exit confirmation, batch live timer chips, segment-level batch entry, and returning to meal plan after closing cook sessions.


### 2026-06-05 - Landing/profile polish and in-app changelog

Changed/decided:

- Removed the decorative hairline from the glass top nav and softened the recipe save-status divider so the rounded nav reads cleaner.
- Landing page feature carousel now has visible previous/next controls in addition to swipe/card selection.
- Landing page final `Start your recipe book` section is now a distinct dark CTA band so it separates clearly from the features section.
- Added a compact in-app changelog under Profile & Settings using a curated static changelog source.
- Fixed a touched-file React lint issue in `RecipeSaveStatus` while preserving the saved-state behavior.

Files touched:

- `app/src/components/layout/Header.tsx`
- `app/src/components/recipes/RecipeSaveStatus.tsx`
- `app/src/components/LandingPage.tsx`
- `app/src/components/profile/ProfileView.tsx`
- `app/src/lib/changelog.ts`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for touched files; existing `<img>` warnings remain in landing/header imagery.
- `npm run build` passed from `app/`.
- `git diff --check` passed.

Follow-ups:

- Deploy to production and manually verify top-nav cleanliness, landing carousel controls, final CTA contrast, and Profile > Changelog.

### 2026-06-05 - Nav, landing carousel, and changelog disclosure fixes

Changed/decided:

- Removed the sticky translucent recipe save-status panel so it no longer appears as an extra strip below the rounded top nav.
- Made the landing feature carousel manual/swipe controlled by removing auto-advance, preventing left-arrow jumps when timing overlaps with rotation.
- Updated the final CTA affordability note to the styled text `Free.`.
- Changed Profile > Changelog entries into collapsed disclosure rows that can expand and recollapse.

Files touched:

- `app/src/components/recipes/RecipeSaveStatus.tsx`
- `app/src/components/LandingPage.tsx`
- `app/src/components/profile/ProfileView.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for touched UI files; existing `<img>` warnings remain in landing/header imagery.
- `npm run build` passed from `app/`.
- `git diff --check` passed.

Follow-ups:

- Deploy and manually verify the top nav, landing carousel back button, final CTA label, and changelog expand/collapse on `https://mychelin-sg.vercel.app`.

### 2026-06-06 - Top nav lower-strip removal

Changed/decided:

- Reworked both authenticated and landing top nav glass styling to remove the remaining lower strip effect.
- Removed the bottom-heavy inset shadow, hard white border, and overflow clipping from the rounded nav pills.
- Replaced that treatment with a simpler translucent fill, soft outer shadow, and white ring so the nav reads as one clean rounded bar.

Files touched:

- `app/src/components/layout/Header.tsx`
- `app/src/components/LandingPage.tsx`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for nav/landing files; existing `<img>` warnings remain.
- `npm run build` passed from `app/`.
- `git diff --check` passed before the memory entry.

Follow-ups:

- Deploy and manually verify that the top nav no longer shows an extra line or panel underneath on `https://mychelin-sg.vercel.app`.

### 2026-06-06 - Mobile hero, onboarding, and OpenAI transcription

Changed/decided:

- Tuned the landing hero for mobile by moving the image crop away from the far-right position and replacing the desktop left wash with a mobile bottom readability scrim.
- Added persisted onboarding fields for cooking goal, desired home-cooking frequency, first capture mode, and onboarding completion.
- Added a new-user onboarding flow gated after signup/new rollout users, with a skip path that marks onboarding complete.
- Updated preferences PATCH to preserve omitted fields so onboarding does not wipe profile settings.
- Added OpenAI speech-to-text capture at `/api/capture/transcribe-whisper`, using `gpt-4o-transcribe-diarize` by default with `diarized_json` output.
- Updated conversation capture to try OpenAI transcription first and keep the existing Gemini chunk transcription as fallback.
- Roadmap updated with the activation/stickiness direction: fast first recipe magic moment, forgiving cooking habit loop, and goal capture without over-gamifying.
- In-app changelog updated for the onboarding and voice-capture release.

Files touched:

- `app/src/components/LandingPage.tsx`
- `app/src/app/globals.css`
- `app/src/components/auth/AuthScreen.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/components/onboarding/OnboardingFlow.tsx`
- `app/src/app/api/user/preferences/route.ts`
- `app/src/app/api/capture/transcribe-whisper/route.ts`
- `app/src/components/capture/ConversationCapture.tsx`
- `app/src/db/schema.ts`
- `app/src/db/ensure-schema.ts`
- `app/drizzle/0020_user_onboarding.sql`
- `app/src/lib/changelog.ts`
- `ROADMAP.md`
- `MEMORY.md`

Checks:

- `npx tsc --noEmit` passed from `app/`.
- Targeted eslint passed for touched files; existing `<img>` warnings remain.
- `npm run build` passed from `app/`.
- `git diff --check` passed before the memory entry.

Follow-ups:

- Deploy and manually verify mobile landing readability, new-user onboarding, Profile > Changelog, and conversation capture with `OPENAI_API_KEY` configured in production.

### 2026-06-07 - Onboarding goals, create recipe sidebar, and AI draft flow

Changed/decided:

- Onboarding goals are now multi-select and persist as a JSON-encoded list in user preferences.
- The recipe sidebar now clearly groups input paths under Create recipe: URL/video import, pasted recipe text, recorded conversation, Ask Mychelin, and manual recipe entry.
- Recipes and Books are now peer sections in the left panel, with Books moved out of the middle of the recipe-creation/list flow.
- Added sidebar and mobile FAB access to recipe conversation capture so users can start it from the recipe list context, not only inside an existing recipe page.
- Added Ask Mychelin first-draft recipe generation via /api/capture/draft-recipe. It uses DeepSeek v4 Flash when DEEPSEEK_API_KEY is configured, then falls back to Gemini. DeepSeek is suitable for structured text drafting/extraction, but not for audio transcription, so OpenAI speech-to-text remains the right first pass for voice capture.
- Checked local project env files for DeepSeek configuration and did not find a Mychelin DEEPSEEK_API_KEY; production needs that Vercel env var before Ask Mychelin uses DeepSeek instead of Gemini fallback.
- In-app changelog updated with the 2026-06-07 recipe creation paths entry.

Files touched:

- app/src/components/onboarding/OnboardingFlow.tsx
- app/src/components/layout/sidebar/SidebarToolbar.tsx
- app/src/components/layout/RecipeSidebar.tsx
- app/src/components/RecipeWorkspace.tsx
- app/src/components/capture/AiDraftRecipeModal.tsx
- app/src/app/api/capture/draft-recipe/route.ts
- app/src/lib/changelog.ts
- ROADMAP.md
- MEMORY.md

Checks:

- npx tsc --noEmit passed from app/.
- Targeted eslint passed for touched files; one existing onboarding <img> warning remains.
- npm run build passed from app/.
- git diff --check passed before this memory entry.

Follow-ups:

- Deploy and manually verify onboarding multi-select, left sidebar Create recipe grouping, Books/Recipes hierarchy, sidebar conversation capture, Ask Mychelin draft creation, and mobile FAB parity.
- Configure DEEPSEEK_API_KEY and optionally DEEPSEEK_MODEL=deepseek-v4-flash in Vercel if DeepSeek should be used in production.

### 2026-06-07 - Recipe input flow polish and worktree cleanup

Changed/decided:

- Treated the dirty worktree as deployed-but-uncommitted production work; local .commandcode agent/session notes are now ignored rather than committed.
- Recipe title entry now treats Untitled recipe as a soft placeholder: clicking into the field clears it visually, while blank blur falls back to Untitled recipe instead of saving null.
- Photo upload now checks HTTP failures, updates the selected recipe cache immediately with the returned photo, and refreshes both recipe detail and recipe list caches so uploaded photos/cover images appear without a stale UI.
- Paste-list ingredients can now be separated by commas or line breaks; parsed commas are not carried into ingredient names or quantities.
- Draft ingredient Done now adds the current draft ingredient before closing the input form.
- Ingredient and step delete controls were enlarged, and the ingredient approximate toggle is more separated from delete.
- Step reordering now uses a larger drag handle, suppresses text selection during drag, and shows a stronger active drag state.
- Cook-with-me timer defaults now use a shared parser that understands explicit ranges, repeated/per-side timing, and common cooking verbs such as pan-fry lightly, stir-fry, simmer, boil, steam, rest, and marinate.
- Attempt history now highlights next-time notes with a CTA to promote those suggested changes into a new version.
- In-app changelog updated with the recipe input polish entry.

Files touched:

- .gitignore
- app/src/components/recipes/RecipeTitleCard.tsx
- app/src/components/recipes/RecipeView.tsx
- app/src/components/recipes/IngredientList.tsx
- app/src/components/recipes/RecipeSteps.tsx
- app/src/components/recipes/AttemptHistory.tsx
- app/src/components/recipes/CookWithMeSession.tsx
- app/src/components/recipes/MultiCookWithMeSession.tsx
- app/src/lib/step-timers.ts
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx tsc --noEmit passed from app/.
- Targeted eslint passed for touched input/cook files; existing RecipeView <img> warnings remain.
- npm run build passed from app/.
- git diff --check passed before this memory entry.

Follow-ups:

- Deploy to production and manually verify title placeholder behavior, mobile photo upload display, comma-separated ingredient paste, Done-on-draft ingredient add, step drag behavior, timer defaults, and next-time promotion CTA.
- Commit the deployed work to clear the repository worktree while leaving .commandcode ignored.

### 2026-06-07 - Internal usage event tracking foundation

Changed/decided:

- Added a platform-agnostic internal usage event layer so Mychelin can track core product usage even if the external analytics vendor changes later.
- Added a privacy-safe usage_events table with user/event/source/recipe/book/meal-plan anchors, sanitized JSON properties, path, and created_at.
- Added lazy ensureUsageEventsTable() so production routes can create the table/indexes even before manual migration application.
- Added trackUsageEvent() helper that is best-effort and catches errors so analytics never breaks product flows.
- Instrumented initial high-signal server events: user signup, onboarding completion, recipe creation, paste capture completion, Ask Mychelin draft completion, OpenAI transcription completion, photo upload, meal planned, cook attempt created, and attempt promoted to version.
- Event properties intentionally avoid recipe text, prompts, transcripts, family stories, photo URLs, raw ingredient names, and raw step content. Only counts, booleans, source/provider labels, model names, and coarse size buckets are stored.

Files touched:

- app/src/db/schema.ts
- app/drizzle/0021_usage_events.sql
- app/src/db/ensure-schema.ts
- app/src/lib/usage-events.ts
- app/src/app/api/auth/signup/route.ts
- app/src/app/api/user/preferences/route.ts
- app/src/app/api/recipes/route.ts
- app/src/app/api/capture/paste/route.ts
- app/src/app/api/capture/draft-recipe/route.ts
- app/src/app/api/capture/transcribe-whisper/route.ts
- app/src/app/api/meal-plans/route.ts
- app/src/app/api/recipes/[id]/photos/route.ts
- app/src/app/api/recipes/[id]/attempts/route.ts
- app/src/app/api/recipes/[id]/attempts/[attemptId]/promote/route.ts
- MEMORY.md

Checks:

- npx tsc --noEmit passed from app/.
- Targeted eslint passed for usage tracking files and instrumented routes.

Follow-ups:

- Future analytics enhancements should extend this event taxonomy and helper rather than sending private recipe data directly to an external analytics platform.
- Add dashboard/query surfaces later for activation, retention, cook-session completion, attempt promotion, AI cost/reliability, and planning conversion.
- If PostHog/Plausible/Vercel Analytics is added, forward sanitized copies from trackUsageEvent rather than duplicating event definitions across the codebase.

### 2026-06-07 - DeepSeek production env configured

Changed/decided:

- Added DEEPSEEK_API_KEY and DEEPSEEK_MODEL to the Mychelin Vercel Production environment.
- The key was read from /home/cluser/agrippa-brain/.env and piped directly to Vercel; no Mychelin .env file was created or modified.
- Confirmed .env* remains ignored by git.
- Do not commit or print the DeepSeek key value.

Files touched:

- MEMORY.md

Checks:

- npx vercel env ls shows DEEPSEEK_API_KEY and DEEPSEEK_MODEL as encrypted Production env vars.

Follow-ups:

- Redeploy production so the serverless functions receive the newly added env vars.
- Ask Mychelin should now use DeepSeek v4 Flash first, with Gemini fallback only if DeepSeek fails.


### 2026-06-07 - Sidebar create collapse and Ask Mychelin production fix

Changed/decided:

- Made the authenticated left-panel Create recipe segment collapsible and slightly larger, with bigger icon touch targets and clearer expanded/collapsed state.
- Diagnosed production Ask Mychelin 503s after DeepSeek env setup: Vercel had DEEPSEEK_MODEL configured with a trailing newline, so the route sent an invalid model string.
- Updated Ask Mychelin provider env reads to trim whitespace for DeepSeek and Gemini values before use.
- Kept authenticated 503 responses more accurate by reporting non-sensitive provider state booleans/model name; unauthenticated requests still return a plain Unauthorized response.
- Re-synced DeepSeek Vercel Production env from the known-good /home/cluser/agrippa-brain/.env source without printing or committing secrets.
- Deployed the final fix to production at https://mychelin-sg.vercel.app.

Files touched:

- app/src/components/layout/sidebar/SidebarToolbar.tsx
- app/src/app/api/capture/draft-recipe/route.ts
- MEMORY.md

Checks:

- npx eslint src/components/layout/sidebar/SidebarToolbar.tsx src/app/api/capture/draft-recipe/route.ts passed from app/.
- npm run build passed from app/.
- git diff --check passed.
- Production smoke: landing page returned HTTP 200.
- Production smoke: unauthenticated Ask route returned plain Unauthorized.
- Production smoke: synthetic DB user login returned HTTP 200 and Ask Mychelin returned HTTP 200 with provider deepseek-v4-flash; synthetic users and temporary /tmp env files were deleted afterward.

Follow-ups:

- User should manually verify the left-panel collapse affordance and Ask Mychelin flow in their real account.
- Avoid storing Vercel env values with pasted trailing whitespace; route now trims defensively, but clean env values are still preferred.


### 2026-06-07 - Sidebar section collapse cleanup

Changed/decided:

- Removed the "5 ways" label from the authenticated sidebar Create recipe header; the chevron alone now indicates collapse state.
- Made Recipes and Books first-tier sidebar sections collapsible, defaulting open.
- Search automatically reopens the Recipes section so search results remain visible.
- Deployed the change to production at https://mychelin-sg.vercel.app.

Files touched:

- app/src/components/layout/RecipeSidebar.tsx
- app/src/components/layout/sidebar/SidebarToolbar.tsx
- MEMORY.md

Checks:

- npx eslint src/components/layout/RecipeSidebar.tsx src/components/layout/sidebar/SidebarToolbar.tsx passed from app/.
- npm run build passed from app/.
- git diff --check passed.
- Production smoke: landing page returned HTTP 200.

Follow-ups:

- User is brainstorming a new "firing up the wok" loading animation; preferred direction should be chosen before generating or implementing the asset.


### 2026-06-07 - Wok loading animations

Changed/decided:

- Replaced the old generic wok loader with a code-native LoadingAnimation component that supports two variants.
- General app loading now uses the calmer Wok Ignition animation: wok silhouette, blue/orange flame, oil shimmer, and heat wisps.
- Ask Mychelin drafting now uses the livelier Hei Burst animation: wok toss, flame burst, sparks, and flying ingredient shapes.
- Kept this as SVG/CSS rather than a GIF so it stays lightweight, themeable, and easy to tune.
- Deployed the change to production at https://mychelin-sg.vercel.app.

Files touched:

- app/src/components/ui/LoadingAnimation.tsx
- app/src/components/capture/AiDraftRecipeModal.tsx
- MEMORY.md

Checks:

- npx eslint src/components/ui/LoadingAnimation.tsx src/components/capture/AiDraftRecipeModal.tsx passed from app/.
- npm run build passed from app/.
- git diff --check passed.
- Production smoke: landing page returned HTTP 200.

Follow-ups:

- User should manually test app boot/loading and Ask Mychelin drafting to judge animation speed and visual personality.


### 2026-06-07 - Meal plan to shopping list v1

Changed/decided:

- Implemented the next roadmap step: visible meal-plan ranges can now generate a shopping list and open the Shopping tab with that exact date range.
- Shopping list generation now returns stable item keys, summary metadata, display quantity labels, and approximate item flags.
- Numeric ingredients are aggregated and adjusted against matching inventory by ingredient/unit.
- Approximate or non-numeric ingredients such as "to taste" now appear in the shopping list instead of being silently dropped.
- Added a privacy-safe shopping_list_generated usage event with meal/recipe/item counts only.
- Updated the in-app changelog with the meal-plan shopping-list release.
- Changed the left-panel Create recipe section to be collapsed by default.
- Deployed the final build to production at https://mychelin-sg.vercel.app.

Files touched:

- app/src/app/api/shopping-list/route.ts
- app/src/components/RecipeWorkspace.tsx
- app/src/components/planner/MealPlanView.tsx
- app/src/components/shopping/ShoppingListView.tsx
- app/src/components/layout/sidebar/SidebarToolbar.tsx
- app/src/lib/usage-events.ts
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx eslint src/components/RecipeWorkspace.tsx src/components/planner/MealPlanView.tsx src/components/shopping/ShoppingListView.tsx src/components/layout/sidebar/SidebarToolbar.tsx src/app/api/shopping-list/route.ts src/lib/usage-events.ts src/lib/changelog.ts passed from app/.
- npm run build passed from app/.
- git diff --check passed before this memory entry.
- Production smoke after final deploy: landing page returned HTTP 200 and unauthenticated shopping-list returned HTTP 401.
- Production smoke with synthetic user passed: login 200, recipe create 201, two ingredients 201/201, inventory create 201, meal plan create 201, shopping list 200.
- Production smoke confirmed inventory subtraction and approximate ingredient handling: rice produced 1.5 kg to buy after 0.5 kg on hand; salt appeared as "to taste". Synthetic user and temporary /tmp env files were deleted afterward.

Follow-ups:

- Manual UI test: in Plan, click Generate shopping list for week and month ranges, confirm Shopping opens with the same dates and expected grouped items.
- Next roadmap item remains Calendar Prep Events: add prep lead-time requirements to recipes and export D-2/D-1 prep reminders plus D-day cooking events.


### 2026-06-08 - Cooking rhythm and PWA reminder foundation

Changed/decided:

- Implemented the first stickiness layer as a practical weekly cooking rhythm instead of a daily streak mechanic.
- Onboarding frequency/goals now seed the user's weekly cooking goal in notification preferences.
- Profile now shows cooked-this-week, planned-this-week, weekly goal, progress, reminder toggles, reminder time, and browser push enable/pause state.
- Added PWA push subscription storage, notification preferences, notification jobs, and a daily Vercel cron dispatch route.
- Cook-with-me attempt creation now queues a privacy-safe post-cook review reminder when review reminders are enabled.
- Service worker now handles push notifications and notification clicks.
- Added VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT to Vercel Production env only; no secret values were printed or committed.
- Preview deployment is available but authenticated smoke is blocked because Preview still lacks JWT_SECRET.

Files touched:

- ROADMAP.md
- app/package.json
- app/package-lock.json
- app/public/sw.js
- app/vercel.json
- app/drizzle/0022_notifications_and_rhythm.sql
- app/src/lib/rhythm.ts
- app/src/lib/changelog.ts
- app/src/db/schema.ts
- app/src/db/ensure-schema.ts
- app/src/components/profile/ProfileView.tsx
- app/src/app/api/user/preferences/route.ts
- app/src/app/api/recipes/[id]/attempts/route.ts
- app/src/app/api/notifications/preferences/route.ts
- app/src/app/api/notifications/rhythm/route.ts
- app/src/app/api/notifications/subscribe/route.ts
- app/src/app/api/notifications/vapid-public-key/route.ts
- app/src/app/api/notifications/dispatch/route.ts

Checks:

- npx eslint on touched notification/profile/rhythm files passed from app/.
- npm run build passed from app/.
- git diff --check passed.
- Vercel Preview deployed: https://mychelin-ibze342bo-brianylms-projects.vercel.app
- Preview unauth checks passed: landing 200, unauth /api/notifications/rhythm 401.
- Preview authenticated smoke could not run because signup returned 500 due missing JWT_SECRET in Preview env; this matches the known preview-auth limitation.

Follow-ups:

- Deploy to production and smoke-test auth plus rhythm/reminder APIs on https://mychelin-sg.vercel.app.
- Hobby Vercel cron only supports daily schedules, so notification dispatch is daily for now. Upgrade scheduling or use a different scheduler if tighter prep/review reminders become important.


### 2026-06-08 - Cooking rhythm production deploy and cron hardening

Changed/decided:

- Deployed cooking rhythm and PWA reminder foundation to production at https://mychelin-sg.vercel.app.
- Hardened /api/notifications/dispatch by removing the temporary query-string cron bypass; it now accepts Vercel cron headers or CRON_SECRET bearer auth.
- Added CRON_SECRET to Vercel Production env without printing or committing it. Initial deploy caught a trailing-whitespace CRON_SECRET issue; removed and re-added it without a newline.

Checks:

- npx eslint src/app/api/notifications/dispatch/route.ts passed from app/.
- npm run build passed from app/.
- Production deploy aliased to https://mychelin-sg.vercel.app.
- Production smoke passed after signup rate limit was worked around with a synthetic DB-seeded user: login 200, me 200, onboarding 200, notification preferences 200 with weeklyGoal 3, rhythm before 200 cooked 0, recipe create 201, attempt create 201 with rating 4.5, rhythm after 200 cooked 1 remaining 2, recipe delete 200, synthetic user cleanup remaining 0.
- Unauthenticated notification dispatch returned 401 and VAPID public-key route returned configured=true.

Follow-ups:

- Signup smoke temporarily hit 429 because repeated agent synthetic signups exhausted the auth rate limit. This is expected; login-based seeded smoke passed.
- Daily Vercel Hobby cron remains the current scheduler constraint.


### 2026-06-08 - Google sign-in implementation

Changed/decided:

- Added native Google OAuth login using the existing Mychelin JWT cookie session rather than migrating to a new auth library.
- Added users.auth_provider, users.google_sub, and users.email_verified schema fields plus migration and route-level ensure helper.
- Added /api/auth/google/start and /api/auth/google/callback Edge routes.
- Google callback exchanges the authorization code, verifies the ID token against Google's JWKS, links verified existing emails, or creates a new Google-backed user with an unusable random password hash.
- Login/signup UI now includes Continue with Google and shows user-friendly Google callback errors.

Files touched:

- app/drizzle/0023_google_oauth_users.sql
- app/src/app/api/auth/google/start/route.ts
- app/src/app/api/auth/google/callback/route.ts
- app/src/components/auth/AuthScreen.tsx
- app/src/db/schema.ts
- app/src/db/ensure-schema.ts
- app/src/lib/auth.ts
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx eslint on Google OAuth routes, AuthScreen, auth helper, schema, and ensure-schema passed from app/ with only the existing Mychelin logo img warning.
- npm run build passed from app/.

Follow-ups:

- Deploy to production and manually test the full Google browser redirect flow with a Google test user. API-only smoke can verify redirect wiring, but it cannot complete Google's hosted login page.


### 2026-06-08 - Google sign-in production deploy

Changed/decided:

- Deployed Google sign-in to production at https://mychelin-sg.vercel.app.
- Added a follow-up safety fix so normal signup, login lookup, and profile preferences ensure the new OAuth user columns before querying users.

Commits:

- 837bcb2 Add Google sign-in
- 861eaf9 Ensure Google auth user columns before auth queries

Checks:

- npx eslint on Google OAuth routes, AuthScreen, auth helper, signup route, user preferences route, schema, and ensure-schema passed from app/ with only the existing Mychelin logo img warning.
- npm run build passed from app/.
- Production deploy aliased to https://mychelin-sg.vercel.app.
- Production smoke passed: landing 200; /api/auth/google/start returned 307 to Google and set the state cookie; bad callback returned 307 to /login with google_state_mismatch; seeded password login 200; /api/auth/me 200; /api/user/preferences 200; OAuth columns were queryable; synthetic user cleanup remaining 0.

Follow-ups:

- Manual browser test required: click Continue with Google on production with a Google test user and confirm it returns to Mychelin logged in.
- If pilot users are outside the Google OAuth test-user list, add them in Google Auth Platform or publish/verify the app when ready.


### 2026-06-08 - Google button visual polish

Changed/decided:

- Restyled the auth screen Continue with Google button to more closely match Google's default white button style: four-color Google mark, Roboto/Arial font stack, standard border, square-ish radius, and neutral Google text color.
- Deployed the polish to production at https://mychelin-sg.vercel.app.

Files touched:

- app/src/components/auth/AuthScreen.tsx
- MEMORY.md

Checks:

- npx eslint src/components/auth/AuthScreen.tsx passed from app/ with only the existing Mychelin logo img warning.
- npm run build passed from app/.
- git diff --check passed.
- Production smoke: /login returned 200 and /api/auth/google/start returned 307 to accounts.google.com with a state cookie.


### 2026-06-08 - Pilot readiness feedback loop

Changed/decided:

- Implemented the first pilot-operations slice: a privacy-safe feedback store/API, a Profile pilot checklist, and lightweight milestone feedback prompts.
- Added pilot_feedback schema, migration, and route-level ensure helper.
- Added /api/pilot/status for the user's MVP loop checklist based on privacy-safe usage events.
- Added /api/pilot/feedback for first_capture, first_cook, first_version, and pilot_general feedback stages.
- Profile now shows a Pilot loop checklist for onboarding, first recipe capture/create, meal plan, shopping list, first cook, and version promotion.
- RecipeWorkspace now prompts once after first capture and once after first cook-with-me completion, using localStorage to avoid repeated prompting.

Files touched:

- ROADMAP.md
- app/drizzle/0024_pilot_feedback.sql
- app/src/app/api/pilot/feedback/route.ts
- app/src/app/api/pilot/status/route.ts
- app/src/components/pilot/PilotFeedbackPrompt.tsx
- app/src/components/pilot/PilotChecklistPanel.tsx
- app/src/components/RecipeWorkspace.tsx
- app/src/components/profile/ProfileView.tsx
- app/src/db/schema.ts
- app/src/db/ensure-schema.ts
- app/src/lib/usage-events.ts
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx eslint on touched pilot/profile/workspace/API/schema files passed from app/.
- git diff --check passed before build/deploy.

Follow-ups:

- Done in 2026-06-08 Pilot version feedback hardening: first promoted-version feedback prompt now appears after attempt promotion.
- Consider an admin/operator pilot dashboard if usage events and feedback need to be reviewed inside the app instead of through DB/API inspection.


### 2026-06-08 - Pilot readiness production deploy

Changed/decided:

- Deployed the pilot readiness feedback loop to production at https://mychelin-sg.vercel.app.
- Added a follow-up fix for pilot feedback comment cleanup so whitespace is normalized correctly before storage.

Commits:

- 9f939ef Add pilot readiness feedback loop
- a798d2c Fix pilot feedback comment cleanup

Checks:

- npx eslint src/app/api/pilot/feedback/route.ts passed from app/.
- npm run build passed from app/.
- Production deploy aliased to https://mychelin-sg.vercel.app.
- Production smoke passed: unauthenticated /api/pilot/status returned 401; synthetic signup returned 201; authenticated /api/pilot/status returned 200 with 6 checklist items; POST /api/pilot/feedback returned 201 for pilot_general; GET /api/pilot/feedback returned 200 with the submitted feedback; synthetic user cleanup remaining 0.

Follow-ups:

- Done in 2026-06-08 Pilot version feedback hardening: first promoted-version feedback prompt now appears after attempt promotion.
- Consider an admin/operator pilot dashboard if usage events and feedback need to be reviewed inside the app instead of through DB/API inspection.


### 2026-06-08 - Pilot version feedback hardening

Changed/decided:

- Added a one-time first_version pilot feedback prompt after a recipe attempt is promoted to a version.
- Polished the Profile Pilot loop checklist with clearer next-step guidance, row descriptions, completion dates, and a manual refresh control.
- Updated pilot checklist API labels so the cook and version steps distinguish attempts, versions, and definitive versions more clearly.
- Updated the in-app changelog entry for the pilot readiness loop.

Files touched:

- app/src/app/api/pilot/status/route.ts
- app/src/components/pilot/PilotChecklistPanel.tsx
- app/src/components/recipes/RecipeView.tsx
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx eslint src/components/recipes/RecipeView.tsx src/components/pilot/PilotChecklistPanel.tsx src/app/api/pilot/status/route.ts src/lib/changelog.ts passed from app/ with only the existing RecipeView img warnings.
- git diff --check passed.
- npm run build passed from app/.
- Production deploy aliased to https://mychelin-sg.vercel.app.
- Production smoke passed: synthetic signup 201; recipe create 201; attempt create 201; attempt promote 201; /api/pilot/status returned 200 and marked version_completed=true with label "Promote an attempt to a version"; synthetic user cleanup remaining 0.

Follow-ups:

- Manually verify in-browser that the first_version feedback modal appears once after promoting an attempt and does not keep reappearing after dismissal.
- Next roadmap slice remains conversation capture / Whisper-first live assistance.


### 2026-06-08 - Realtime conversation capture production deploy

Changed/decided:

- Added an authenticated /api/capture/realtime-transcription Edge route that exchanges browser SDP with OpenAI Realtime using the server-side OPENAI_API_KEY, so the browser never sees the secret.
- Updated ConversationCapture to try OpenAI Realtime WebRTC transcription first.
- Added a browser SpeechRecognition live-caption fallback for production sessions where OpenAI Realtime is unavailable or not configured.
- Kept the existing chunked OpenAI/Gemini transcription path as the final fallback and reduced chunk duration from 4s to 3s.
- The live helper now displays Realtime, Browser, or Backup caption mode and marks partial transcript text while it is updating.
- Updated ROADMAP.md and in-app changelog copy to reflect the realtime-first, fallback-backed behavior.

Files touched:

- ROADMAP.md
- app/src/app/api/capture/realtime-transcription/route.ts
- app/src/components/capture/ConversationCapture.tsx
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx eslint src/components/capture/ConversationCapture.tsx src/app/api/capture/realtime-transcription/route.ts src/lib/changelog.ts passed from app/.
- git diff --check passed.
- npm run build passed from app/.
- Production deploy aliased to https://mychelin-sg.vercel.app.
- Production smoke passed: /app returned 200; unauthenticated /api/capture/realtime-transcription returned 401; seeded production login returned 200; authenticated empty-SDP request returned 503 with "OpenAI Realtime transcription is not configured. Add OPENAI_API_KEY."; seeded user cleanup remaining 0.

Follow-ups:

- Add OPENAI_API_KEY to Vercel Production to enable the OpenAI Realtime path; current production will use browser live captions first, then chunked backup.
- Manually test microphone flow in Chrome/Safari: start conversation, confirm browser live captions appear, stop, label speaker, and extract/save recipe.
- Real-audio pilot validation still needed for dialect accuracy, latency, and whether browser captions are good enough before OpenAI Realtime is configured.


### 2026-06-08 - DeepSeek-first capture text reasoning

Changed/decided:

- Added shared DeepSeek helper for OpenAI-compatible chat completions using DEEPSEEK_API_KEY, optional DEEPSEEK_BASE_URL, and DEEPSEEK_MODEL defaulting to deepseek-v4-flash.
- Updated conversation assist to use DeepSeek first for translated gist, missing cues, uncertain terms, and suggested questions; Gemini remains optional fallback only if configured.
- Updated conversation-to-recipe extraction and shared paste/URL extraction helper to use DeepSeek first for low-cost text reasoning.
- Updated app copy and docs so Gemini is no longer described as required for text reasoning/extraction.
- Confirmed Vercel Production already has DEEPSEEK_API_KEY and DEEPSEEK_MODEL. DEEPSEEK_BASE_URL is optional because the helper defaults to https://api.deepseek.com.

Files touched:

- MYCHELIN.md
- README.md
- ROADMAP.md
- app/src/lib/deepseek.ts
- app/src/lib/ai-extract.ts
- app/src/app/api/capture/conversation-assist/route.ts
- app/src/app/api/capture/extract/route.ts
- app/src/app/api/capture/paste/route.ts
- app/src/app/api/capture/url/route.ts
- app/src/components/capture/ConversationCapture.tsx
- app/src/components/capture/PasteRecipeModal.tsx
- app/src/components/recipes/RecipeView.tsx
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- npx eslint on DeepSeek helper, capture routes, capture UI, RecipeView, and changelog passed from app/ with only existing RecipeView img warnings.
- git diff --check passed.
- npm run build passed from app/.
- Production deploy aliased to https://mychelin-sg.vercel.app.
- Production smoke passed: seeded login 200; /api/capture/conversation-assist returned 200 with gist present and 4 suggested questions; /api/capture/paste returned 200 with provider=deepseek and 2 ingredients; seeded users and usage events cleaned up with remaining=0.

Follow-ups:

- Add OPENAI_API_KEY to Vercel Production to enable OpenAI Realtime/transcription; DeepSeek does not transcribe audio.
- Manually test full conversation flow in browser: live captions, DeepSeek suggested questions, stop, label speaker, extract/save recipe.


### 2026-06-08 - OpenAI production key enabled

Changed/decided:

- User added OPENAI_API_KEY to Vercel Production.
- Vercel automatically created a new Production deployment after the env var was added.
- Confirmed the latest Production deployment is Ready and the live app responds at https://mychelin-sg.vercel.app.

Checks:

- npx vercel env ls shows OPENAI_API_KEY present in Production, value encrypted.
- npx vercel inspect mychelin-bs3orrxiq-brianylms-projects.vercel.app --wait reported Ready.
- Production smoke passed: /app returned 200; seeded login returned 200; authenticated empty-SDP POST to /api/capture/realtime-transcription returned 400 "SDP offer is required" instead of the previous 503 missing OpenAI key; seeded user cleanup remaining 0.

Follow-ups:

- Manual browser microphone test is now the next required validation: start conversation capture, confirm OpenAI Realtime captions connect before browser fallback, stop, label speaker, and extract/save recipe.

### 2026-06-08 - Landing hero crop adjustment

Changed/decided:

- Nudged the landing hero image crop slightly to improve spacing between the two visible human subjects without changing the asset.
- Deployed the adjustment to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/app/globals.css`

Checks:

- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production landing page returned HTTP 200.

Follow-ups:

- User should visually confirm the hero crop on mobile and desktop; if either subject still feels too tight, adjust object-position by another small increment.

### 2026-06-08 - Conversation capture immediate recording fix

Changed/decided:

- Changed recipe conversation capture so microphone recording starts immediately after mic permission instead of waiting for the OpenAI Realtime handshake.
- Added a visible audio-level meter and "Recording now" state so users can tell whether Mychelin is hearing audio even before transcript text appears.
- Moved OpenAI Realtime startup to a background attempt with a short timeout; browser live captions remain active when OpenAI Realtime is unavailable.
- Confirmed current OpenAI docs show `gpt-realtime-whisper` is the intended realtime transcription model, priced per audio minute, and free-tier realtime transcription is not supported.
- Deployed the fix to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/components/capture/ConversationCapture.tsx`

Checks:

- Focused `npx eslint src/components/capture/ConversationCapture.tsx` passed.
- `git diff --check` passed.
- Full `npm run lint` still fails on existing unrelated repo lint debt.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/` and `/app` returned HTTP 200.

Follow-ups:

- User should retest Record conversation in-browser: after mic permission, the modal should immediately show Recording now and an audio meter; live text should appear via OpenAI Realtime if billing/tier is active, or via browser captions where supported.
- If OpenAI Realtime remains unavailable after billing setup, inspect `/api/capture/realtime-transcription` production logs for the provider status and consider migrating the handshake to the latest documented realtime transcription session flow if needed.

### 2026-06-08 - Conversation transcript fallback hardening

Changed/decided:

- Updated conversation capture so short-batch transcription runs in parallel with browser live captions, preventing a blank chat if the browser recognizer claims to start but emits no text.
- Reduced audio chunk duration to 2.5 seconds and suppresses delayed chunk text when recent live captions have already appeared, avoiding obvious duplicates.
- Added an in-chat "Listening for words..." placeholder when audio is detected but no transcript text has appeared yet.
- Deployed the change to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/components/capture/ConversationCapture.tsx`

Checks:

- Focused `npx eslint src/components/capture/ConversationCapture.tsx` passed.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/` and `/app` returned HTTP 200.

Follow-ups:

- User should retest by speaking immediately after recording starts. Expected: audio meter moves; if live caption events fire, text appears directly; if not, the chat shows the listening placeholder and short-batch transcript should appear when speech transcription is available.
- If no transcript appears after this change, inspect production logs for `/api/capture/transcribe-whisper` and `/api/capture/realtime-transcription`; likely remaining cause is OpenAI billing/tier or unsupported browser speech recognition on the test device.

### 2026-06-09 - Pilot onboarding and utility UI polish

Changed/decided:

- Split onboarding into a three-step flow: goals, cooking rhythm, and first recipe capture path.
- Replaced Profile plain loading text with skeleton loading sections that match the profile layout.
- Added a Mychelin `/app` backlink to Google Calendar, Outlook, and ICS event descriptions.
- Fixed shopping-list date selector overflow by stacking/wrapping date fields on small screens.
- Tightened cook-with-me timer controls from `1 min` labels to `-1m` and `+1m` with smaller non-wrapping text in single and multi-dish sessions.
- Delayed the first-capture pilot feedback prompt by 60 seconds and updated copy so it asks after users have had time to review the generated recipe.
- Deployed the UI batch to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/components/onboarding/OnboardingFlow.tsx`
- `app/src/components/profile/ProfileView.tsx`
- `app/src/lib/calendar.ts`
- `app/src/components/shopping/ShoppingListView.tsx`
- `app/src/components/recipes/CookWithMeSession.tsx`
- `app/src/components/recipes/MultiCookWithMeSession.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/components/pilot/PilotFeedbackPrompt.tsx`

Checks:

- Focused ESLint on touched app files passed with only the existing onboarding `<img>` warning.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/` and `/app` returned HTTP 200.

Follow-ups:

- User should test the three-step onboarding on a fresh account, Profile loading skeletons, shopping date controls on mobile, calendar export descriptions, cook-with-me timer button alignment, and first-capture feedback prompt timing.
- Recipe-specific calendar backlinks still require a reliable deep-link route/query handling for selected recipes; current implementation links back to the app.

### 2026-06-09 - Authenticated recipe deep links

Changed/decided:

- Added authenticated private recipe deep links via `/app?recipe=<id>` by hydrating `selectedRecipeId` from the URL in `RecipeStoreProvider`.
- Recipe selection now keeps the `recipe` query parameter in sync, and clearing selection removes the query parameter.
- Browser back/forward listens for `popstate` and restores selection from the URL.
- Calendar event descriptions now link to the exact recipe when the meal plan has a recipe id, falling back to `/app` otherwise.
- Deployed the deep-link update to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/store/RecipeStore.tsx`
- `app/src/lib/calendar.ts`
- `app/src/components/planner/MealPlanView.tsx`

Checks:

- Focused `npx eslint src/store/RecipeStore.tsx src/lib/calendar.ts src/components/planner/MealPlanView.tsx` passed.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/`, `/app`, and `/app?recipe=1` returned HTTP 200.

Follow-ups:

- Manually test logged-in browser behavior: click a recipe and confirm URL becomes `/app?recipe=<id>`; refresh and confirm the same recipe opens; clear back to recipe grid and confirm the query clears.
- Verify exported calendar events include `Open in Mychelin: https://mychelin-sg.vercel.app/app?recipe=<id>` for planned meals.
- Shared `/shared/<token>` links remain separate from private authenticated deep links.

### 2026-06-09 - Internal usage analytics dashboard

Changed/decided:

- Added an internal product usage dashboard at `/admin/analytics`.
- Added a protected aggregate analytics API at `/api/admin/analytics`, gated by logged-in email in `ANALYTICS_ADMIN_EMAILS` or `ADMIN_EMAILS`.
- Dashboard tracks total/new/active users, activation funnel, daily event volume, top usage events, capture sources/providers, onboarding goals, cooking rhythm, first capture modes, pilot feedback, and recent event metadata.
- Kept the dashboard privacy-safe: it does not return recipe text, prompts, transcripts, photos, family stories, or uploaded content.
- Deployed the dashboard to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/app/admin/analytics/page.tsx`
- `app/src/app/api/admin/analytics/route.ts`

Checks:

- Focused `npx eslint src/app/api/admin/analytics/route.ts src/app/admin/analytics/page.tsx` passed.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/`, `/app`, and `/admin/analytics` returned HTTP 200.
- Production `/api/admin/analytics` returned HTTP 401 without auth, as intended.

Follow-ups:

- Add the operator login email to Vercel `ANALYTICS_ADMIN_EMAILS` or `ADMIN_EMAILS`; otherwise the dashboard shell loads but the API will return 403 after login.
- As pilot usage grows, consider adding cohort filtering by signup date/source and exportable CSV snapshots.

### 2026-06-09 - Privacy and access-control hardening

Changed/decided:

- Audited high-risk API surfaces for cross-user access: auth, recipes, recipe search, recipe versions, attempts, photos, books, book recipes, book analysis, sharing, meal plans, shopping list, inventory, notifications, pilot feedback, and admin analytics.
- Fixed recipe search diagnostics so debug/sample ingredient counts are scoped only to recipes visible to the current user.
- Fixed recipe share-link creation so users can only create share links for recipes they can access.
- Fixed book recipe add/remove paths so editors can only add recipes they can access and remove logging no longer reveals guessed recipe titles.
- Fixed book principle analysis so recipe contents are read only after book membership is verified.
- Fixed recipe version tree/base-version/compare queries so guessed version ids or fork descendants outside the user's visible recipes are not returned or used.
- Fixed cover-photo selection so the cover must be one of the recipe's uploaded photos.
- Added shared admin email gating in `app/src/lib/admin-auth.ts` and applied it to admin analytics, the version migration endpoint, and global ingredient-catalog writes.
- Deployed the privacy hardening to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/lib/admin-auth.ts`
- `app/src/app/api/admin/analytics/route.ts`
- `app/src/app/api/admin/migrate-versions/route.ts`
- `app/src/app/api/books/[id]/analyze-principles/route.ts`
- `app/src/app/api/books/[id]/recipes/route.ts`
- `app/src/app/api/ingredient-catalog/route.ts`
- `app/src/app/api/ingredient-catalog/[id]/route.ts`
- `app/src/app/api/recipes/[id]/photos/route.ts`
- `app/src/app/api/recipes/[id]/versions/route.ts`
- `app/src/app/api/recipes/[id]/versions/compare/route.ts`
- `app/src/app/api/recipes/search/route.ts`
- `app/src/app/api/share/route.ts`

Checks:

- Focused ESLint on touched files passed.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/` and `/app` returned HTTP 200.
- Production unauthenticated checks returned HTTP 401 for `/api/recipes/search`, `/api/share`, `/api/books/1/analyze-principles`, and catalog write `/api/ingredient-catalog`.

Follow-ups:

- Uploaded recipe photos and voice clips are still public Vercel Blob URLs once someone has the URL; access to URL discovery/listing is gated, but true private media would require signed/private blob delivery.
- Shared links remain intentionally public to anyone with the token; token management/revocation should stay visible in the sharing UI.
- Consider adding automated two-user isolation tests before pilot launch.

### 2026-06-10 - Sidebar library hierarchy and OCR placement

Changed/decided:

- Renamed the authenticated sidebar's top recipe section from `Recipes` to `Recipe library` so it reads as the user's saved/captured recipe library rather than another create action.
- Demoted the Books create action from a `+ New` text button to a compact icon-only `Create book` action, reducing mid-screen pull away from the primary Create recipe path.
- Updated empty Books copy so books are framed as later organization, not a required first action.
- Decided OCR should be a dedicated `Scan recipe photo` capture path under Create recipe, separate from Import URL and Paste recipe text. OCR output should feed the same recipe parser as pasted text while preserving the original image as provenance.
- Updated `ROADMAP.md` to include scanned recipe photos in AI recipe capture and a dedicated OCR/photo import workflow.
- Deployed the sidebar copy/hierarchy update to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/components/layout/RecipeSidebar.tsx`
- `ROADMAP.md`

Checks:

- Focused `npx eslint src/components/layout/RecipeSidebar.tsx` passed.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/` and `/app` returned HTTP 200.

Follow-ups:

- Implement the actual OCR flow as a new Create recipe action: capture/upload image, run OCR, show extracted text for correction, then parse into recipe fields.

### 2026-06-10 - One-click Create recipe route presentation

Changed/decided:

- Removed the Create recipe accordion interaction from the authenticated sidebar because it added an unnecessary extra click before recipe capture.
- Kept the input-route mental model as visual grouping only: `Capture from real life`, `Import existing recipe`, and `Start from scratch`.
- Existing route buttons are now directly visible and one-click: Live conversation, Import URL/video, Paste recipe text, Ask Mychelin, and Manual recipe.
- Did not add a disabled Scan photo/OCR button yet; the OCR route should appear when the actual OCR flow exists, not as a dead affordance.
- Deployed the sidebar route-presentation update to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `app/src/components/layout/sidebar/SidebarToolbar.tsx`

Checks:

- Focused `npx eslint src/components/layout/sidebar/SidebarToolbar.tsx` passed.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/` and `/app` returned HTTP 200.

Follow-ups:

- When OCR is implemented, add `Scan recipe photo` as the first one-click route under `Capture from real life`, alongside Live conversation.

### 2026-06-11 - Pilot control-plane pause: privacy smoke, runbook, analytics

Changed/decided:

- Paused feature progress to regain operational clarity before inviting pilot users.
- Added a two-user privacy smoke test that creates synthetic users and verifies User A cannot access User B private recipes, recipe search results, share-link creation, books/book recipes/book analysis, meal plans, attempts, versions, version compare, or admin analytics.
- Added optional Turso cleanup for the synthetic smoke-test users when `MYCHELIN_CLEANUP_USERS=1`, `TURSO_DATABASE_URL`, and `TURSO_AUTH_TOKEN` are available in the shell.
- Added a pilot runbook centered on the core MVP loop: signup/onboarding, first recipe capture, meal plan, shopping list, cook-with-me, attempt notes, and promote-to-version.
- Added an analytics operating guide for the existing first-party `/admin/analytics` dashboard and privacy-safe event rules.

Files touched:

- `ANALYTICS.md`
- `PILOT_RUNBOOK.md`
- `app/package.json`
- `app/scripts/privacy-smoke.mjs`

Checks:

- `node --check app/scripts/privacy-smoke.mjs` passed.
- Focused `npx eslint scripts/privacy-smoke.mjs` passed from `app/`.
- `git diff --check` passed.
- Production privacy smoke passed against `https://mychelin-sg.vercel.app`: 32 assertions, including cross-user denials and synthetic Turso user cleanup.
- Full `npm run lint` still fails on pre-existing unrelated lint debt across scripts/books/capture/PWA/version components; not introduced by this batch.

Follow-ups:

- Use `cd app && MYCHELIN_BASE_URL=https://mychelin-sg.vercel.app npm run smoke:privacy` before each pilot wave or risky privacy-related change.
- Add operator emails to `ANALYTICS_ADMIN_EMAILS` or `ADMIN_EMAILS` in Vercel before relying on the analytics dashboard in pilot operations.
- Clear the pre-existing full-project lint debt separately so future pilot-readiness checks can use full `npm run lint` as a clean gate.

### 2026-06-11 - Analytics admin email added

Changed/decided:

- Added `brianyaplm@hotmail.com` to the production `ANALYTICS_ADMIN_EMAILS` Vercel environment variable.
- Redeployed production so the live `/admin/analytics` API can read the new env value.

Checks:

- `npx vercel env ls` confirmed no prior analytics admin env var was configured before this addition.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/admin/analytics` returned HTTP 200.
- Production unauthenticated `/api/admin/analytics` returned HTTP 401, as intended.

Follow-ups:

- Log in as `brianyaplm@hotmail.com` and open `/admin/analytics` to confirm the authenticated API path returns data instead of 403.

### 2026-06-11 - Admin analytics registered-user outreach view

Changed/decided:

- Added an admin-only registered-users section to `/admin/analytics` so pilot operators can see user id, name, email, signup date, last tracked activity, onboarding fields, 30-day privacy-safe usage counts, and latest feedback metadata.
- Added copy-all-emails and per-user mailto links for pilot feedback outreach.
- Extended `/api/admin/analytics` to return the registered-user usage array only after the existing `ANALYTICS_ADMIN_EMAILS` / `ADMIN_EMAILS` gate passes.
- Updated `ANALYTICS.md` to document that email/name/id are PII and only allowed inside the protected admin outreach view.
- Deployed the change to production at `https://mychelin-sg.vercel.app`.

Files touched:

- `ANALYTICS.md`
- `app/src/app/admin/analytics/page.tsx`
- `app/src/app/api/admin/analytics/route.ts`

Checks:

- Focused `npx eslint src/app/api/admin/analytics/route.ts src/app/admin/analytics/page.tsx` passed from `app/`.
- `git diff --check` passed.
- `npm run build` passed from `app/`.
- `npx vercel --prod --yes` completed and aliased production to `https://mychelin-sg.vercel.app`.
- Production `/admin/analytics` returned HTTP 200.
- Production unauthenticated `/api/admin/analytics` returned HTTP 401.
- Production privacy smoke passed: 32 assertions, including authenticated non-admin `/api/admin/analytics` returning 403 and synthetic Turso user cleanup.

Follow-ups:

- Log in as `brianyaplm@hotmail.com` and open `/admin/analytics`; the registered-users table should appear under the summary cards.
- Consider CSV export later if outreach volume grows beyond manual pilot follow-up.

### 2026-06-12 - Pilot blocker pass and core-loop smoke test

Changed/decided:

- User confirmed admin analytics access works for `brianyaplm@hotmail.com`.
- Kept feature progress paused and ran a pilot-blocker pass focused only on the MVP loop and privacy boundaries.
- Added `app/scripts/pilot-smoke.mjs`, a single-user production smoke for signup, recipe creation, planner recipe discovery, meal planning, shopping-list generation, cook attempt creation, attempt promotion to version/definitive version, pilot checklist status, pilot feedback, and non-admin analytics denial.
- Added `npm run smoke:pilot` and documented it in `PILOT_RUNBOOK.md` and `ANALYTICS.md` as a pre-pilot gate alongside `smoke:privacy`.
- No production runtime code changed and no deploy was needed for this tooling/docs checkpoint.

Files touched:

- `ANALYTICS.md`
- `PILOT_RUNBOOK.md`
- `app/package.json`
- `app/scripts/pilot-smoke.mjs`

Checks:

- `node --check app/scripts/pilot-smoke.mjs` passed.
- Focused `npx eslint scripts/pilot-smoke.mjs scripts/privacy-smoke.mjs` passed from `app/`.
- `git diff --check` passed.
- Production `smoke:pilot` passed against `https://mychelin-sg.vercel.app`: 42 assertions and synthetic Turso user cleanup.
- Production `smoke:privacy` passed against `https://mychelin-sg.vercel.app`: 32 assertions and synthetic Turso user cleanup.

Follow-ups:

- The core API pilot path currently has no automated blocker based on production smoke results.
- The next real blocker pass should be a human UI dry-run using the runbook, because the smoke verifies APIs but not mobile interaction friction, copy clarity, camera/photo flows, or cook-with-me ergonomics.

### 2026-06-12 - Pilot navigation and install-prompt polish

Changed/decided:

- Fixed the left-panel Create recipe section so it is collapsed by default and can be expanded from the Create recipe header.
- Made the mobile hamburger open the recipe drawer from Fridge, Shopping, and Meal Plan views, not only the Recipes view. Non-recipe views use a mobile-only drawer so desktop layouts are unchanged.
- Clarified Profile cooking rhythm copy: the weekly goal is a dish goal and counts completed cook-with-me attempts, not cooking days or generic meals.
- Reduced Add to Home Screen prompt aggressiveness: it now waits two minutes, appears at most once per session, snoozes for seven days after being shown, and snoozes for thirty days after dismissal.
- Added an in-app changelog entry for this pilot polish batch.

Files touched:

- `app/src/components/InstallPrompt.tsx`
- `app/src/components/RecipeWorkspace.tsx`
- `app/src/components/layout/RecipeSidebar.tsx`
- `app/src/components/layout/sidebar/SidebarToolbar.tsx`
- `app/src/components/profile/ProfileView.tsx`
- `app/src/lib/changelog.ts`

Checks:

- Focused `npx eslint src/components/RecipeWorkspace.tsx src/components/layout/RecipeSidebar.tsx src/components/layout/sidebar/SidebarToolbar.tsx src/components/profile/ProfileView.tsx src/components/InstallPrompt.tsx` passed from `app/`.
- `git diff --check` passed.
- `npm run build` passed from `app/`.

Follow-ups:

- Deploy to production and verify on mobile: hamburger from Fridge/Shopping/Meal Plan, collapsed Create recipe section, Profile dish-goal wording, and quieter install prompt behavior.

### 2026-06-12 - Discovery note: localized multimodal food understanding

Changed/decided:

- Treated the HawkerSense/Wong Qi Han note as discovery input for Mychelin rather than a current pilot feature.
- Public web search did not surface reliable primary/public sources confirming the specific HawkerSense architecture, App Store/AsiaOne claims, or quoted UX details, so the roadmap marks those claims as unverified competitor intelligence.
- Added a roadmap section for localized multimodal food understanding: Mychelin should eventually treat scanned/photo recipe inputs as provenance plus Singapore family-cooking context, not generic OCR/object detection only.
- Added future prompt-layer notes for Singapore-aware multimodal capture: dish-family context, local/dialect term preservation, hidden/ambiguous sauce/gravy/oil handling, follow-up questions, and uncertainty instead of hallucinated precision.
- Reaffirmed that Mychelin should not become a nutrition tracker; use confidence/cookability/family-confirmation signals instead of health-style grades.

Files touched:

- `ROADMAP.md`

Checks:

- `git diff --check` passed for the docs-only roadmap update.

References used:

- Nutrition5k paper: food-image nutritional understanding is challenging and needs richer datasets/labels.
- FoodLMM paper: general multimodal models still underperform in specialized food domains, motivating food-specific multimodal training/prompting.

Follow-ups:

- Revisit this after the first pilot dry-run, before building Scan recipe photo/OCR beyond basic text extraction.

### 2026-06-17 - Starter recipes, heat chips, and activity reviews

Changed/decided:

- Added editable onboarding starter recipes for tau yu bak, garlicky xiao bai cai, and onion omelette. Selecting a starter creates a private recipe through the normal authenticated recipe API.
- Centralized heat metadata parsing from instruction tips and rendered heat as chips in step editing, single cook-with-me, and multi-dish cook-with-me instead of showing raw [heat:...] tags.
- Split cook-session ease from dish rating: cook-with-me completion now asks how easy the cooking session was; dish ratings happen later from Activity after eating.
- Added dish_rating to recipe attempts with a Drizzle migration and lazy production schema ensure helper.
- Added an authenticated Activity tab/API that lists the current user attempts by day/meal and lets users save half-star dish ratings. The activity API is scoped to recipe_attempts.user_id, not other book members attempts.
- Updated roadmap follow-up for making Heritage & Family and versions/refinement less dense and more prompt-driven.
- Added an in-app changelog entry for this batch.

Files touched:

- ROADMAP.md
- app/drizzle/0025_recipe_attempt_dish_rating.sql
- app/src/app/api/activity/route.ts
- app/src/app/api/recipes/[id]/attempts/route.ts
- app/src/app/api/recipes/[id]/attempts/[attemptId]/route.ts
- app/src/components/RecipeWorkspace.tsx
- app/src/components/activity/ActivityView.tsx
- app/src/components/layout/BottomNav.tsx
- app/src/components/layout/DesktopNav.tsx
- app/src/components/onboarding/OnboardingFlow.tsx
- app/src/components/recipes/AttemptHistory.tsx
- app/src/components/recipes/CookWithMeSession.tsx
- app/src/components/recipes/HeatChip.tsx
- app/src/components/recipes/MultiCookWithMeSession.tsx
- app/src/components/recipes/RecipeSteps.tsx
- app/src/db/ensure-schema.ts
- app/src/db/schema.ts
- app/src/lib/changelog.ts
- app/src/lib/instruction-heat.ts
- app/src/lib/starter-recipes.ts

Checks:

- Focused npx eslint passed for touched app files with two existing-style @next/next/no-img-element warnings.
- npm run build passed from app/.

Follow-ups:

- Human-test onboarding starter creation on a fresh account.
- Human-test Activity after a cook-with-me attempt, especially saving dish rating and navigating back to recipe.
- Heritage/family and versions/refinement UI simplification remains roadmap work.

### 2026-06-17 - Ingredient trailing quantity parser and details autosave fix

Changed/decided:

- Fixed ingredient paste parsing for trailing quantities/units such as potato 1kg, potato 1 kg, garlic 3 cloves, and onion 2 pcs.
- Fixed cuisine autosave by passing the selected combobox value directly into the recipe field save path instead of relying on same-tick React state.
- Updated Save now to explicitly flush title, description, cuisine, prep time, cook time, and yield, not only blur the currently focused field.
- Left unrelated AGENTS.md worktree changes untouched.

Files touched:

- app/src/components/recipes/IngredientList.tsx
- app/src/components/recipes/RecipeDetailsCard.tsx
- app/src/components/recipes/RecipeView.tsx
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- Focused npx eslint passed for IngredientList, RecipeDetailsCard, and RecipeView with existing no-img warnings in RecipeView.
- npm run build passed from app/.

Follow-ups:

- Human-test paste list with potato 1kg, potato 1 kg, 1kg potato, and a comma-separated list.
- Human-test Details cuisine change and Save now on an existing recipe.


### 2026-06-18 - Rating, prompt, and install prompt polish

Changed/decided:

- Improved paste-list ingredient parsing for quantity-first clove phrasing such as 3 garlic cloves, while keeping the stored unit canonical as clove.
- Changed the paste-list preview to show parsed quantity, unit, and ingredient name before saving, making parser mistakes easier to catch.
- Delayed first recipe-capture pilot feedback from 1 minute to 10 minutes so users can read the created recipe before being asked for comments.
- Removed the automatic Add to Home Screen popup from the root app shell while keeping PWA registration intact.
- Added a shared half-star dish rating component and wired the same dishRating attempt field into Activity and recipe Attempt history.
- Updated post-cook reminder and Activity/Attempts copy to ask how the dish turned out instead of using the awkward rate-after-eating phrasing.

Files touched:

- app/src/app/api/recipes/[id]/attempts/route.ts
- app/src/app/layout.tsx
- app/src/components/RecipeWorkspace.tsx
- app/src/components/activity/ActivityView.tsx
- app/src/components/recipes/AttemptHistory.tsx
- app/src/components/recipes/HalfStarRating.tsx
- app/src/components/recipes/IngredientList.tsx
- app/src/lib/changelog.ts
- app/src/lib/starter-recipes.ts

Checks:

- git diff --check passed.
- Targeted npx eslint passed for touched files with one existing no-img warning in ActivityView.
- npm run build passed from app/.
- Full npm run lint still fails on older unrelated repo-wide lint issues (scripts any types, books unescaped text/any types, older hook lint rules, etc.).

Follow-ups:

- Human-test paste list examples: 3 garlic cloves, garlic 3 cloves, potato 1kg, and comma-separated mixed lists.
- Human-test saving dish rating from Activity and from a recipe attempt; both should update the same attempt rating.
- If users still want install guidance, expose it as a quiet Profile action instead of an automatic popup.


### 2026-06-18 - Recipe input form metadata vs heritage cleanup

Changed/decided:

- Kept the recipe description field because it powers recipe cards/search, but relabeled it as Quick summary and clarified that family memories/provenance belong in Heritage.
- Renamed the collapsed Details section to Library info: short summary, cuisine/dish style, timing, yield, and book placement.
- Clarified cuisine as Cuisine / dish style and renamed the Singapore option group from Singapore Heritage to Singapore dish styles to avoid collision with Heritage & Family.
- Clarified Heritage & Family as the place for family story, source, spoken language, voice recordings, and ratings.
- Added optional helper text support to EditableField and Combobox to guide users without adding new fields.

Files touched:

- app/src/components/ui/EditableField.tsx
- app/src/components/ui/Combobox.tsx
- app/src/components/recipes/RecipeDetailsCard.tsx
- app/src/components/recipes/RecipeView.tsx
- app/src/components/recipes/StorySection.tsx
- app/src/components/heritage/CulturalContextCard.tsx
- app/src/lib/changelog.ts

Checks:

- git diff --check passed.
- Targeted npx eslint passed for touched files with existing no-img warnings in RecipeView.
- npm run build passed from app/.

Follow-ups:

- Human-test whether Library info feels optional enough on mobile.
- Consider a later structural pass to flatten nested collapsible sections inside Heritage & Family if the section still feels too dense.


### 2026-06-18 - Manual recipe scratchpad replacement

Changed/decided:

- Replaced the manual recipe entry point with a scratchpad-first modal instead of immediately creating a blank draft recipe.
- Added a deterministic manual recipe parser for common ingredient quantity/unit patterns, section headings, cooking steps, heat cues, and visible timer text.
- Manual scratchpad flow requires a recipe title and at least one step before creating the recipe. Ingredients are parsed and encouraged but not required.
- The review screen shows parsed ingredients, parsed steps, heat chips, timer chips, and unstructured leftovers before saving.
- Sidebar Manual recipe, mobile FAB Manual recipe, and the card-grid create-recipe event now open the same scratchpad flow.
- Created recipes are saved through the existing /api/recipes POST path with status active and version 1 creation, preserving the rest of the recipe workflow.

Files touched:

- app/src/lib/manual-recipe-parser.ts
- app/src/components/capture/ManualRecipeScratchpadModal.tsx
- app/src/components/RecipeWorkspace.tsx
- app/src/components/layout/RecipeSidebar.tsx
- app/src/components/layout/sidebar/SidebarToolbar.tsx
- app/src/lib/changelog.ts

Checks:

- Targeted npx eslint passed for touched files.
- git diff --check passed.
- npm run build passed from app/.

Follow-ups:

- Human-test the manual scratchpad with headings and no headings, especially ingredient-only lines versus step lines.
- Consider adding an AI fallback for messy conversational scratchpad text after pilot feedback.
- Consider inline editing on the review screen if users find returning to the scratchpad too indirect.


### 2026-06-18 - Capture review before saving extracted recipes

Changed/decided:

- Added a shared captured-recipe review surface for AI/import outputs before they mutate an existing recipe.
- Paste text and URL import now extract into a review screen showing recipe summary, source, ingredients, and steps; Save reviewed recipe performs the PATCH.
- Conversation capture now extracts to review after speaker naming, keeps a transcript excerpt visible for provenance, and only saves after explicit confirmation.
- URL import failures now offer paste fallback or saving the source link only.

Files touched:

- app/src/components/capture/RecipeCaptureReview.tsx
- app/src/components/capture/PasteRecipeModal.tsx
- app/src/components/capture/ConversationCapture.tsx
- app/src/lib/changelog.ts

Checks:

- Targeted npx eslint passed for capture review, paste modal, and conversation capture.
- git diff --check passed.
- npm run build passed from app/.

Follow-ups:

- Human-test URL import against common recipe pages and blocked sites.
- Human-test conversation capture with a short mixed-language transcript to confirm review provenance feels useful.


### 2026-06-18 - Dialect transcription fallback hotfix

Changed/decided:

- Production testing showed conversation capture still reports OpenAI Realtime unavailable and Hokkien transcription quality is poor.
- Kept the realtime attempt path, but stopped browser live captions from suppressing chunked AI transcription results unless a reliable realtime stream is actually active.
- Increased chunk length from 2.5s to 4.5s to give dialect transcription more context.
- Switched chunk fallback priority to Gemini dialect transcription first when configured, then OpenAI.
- Sent Hokkien/Minnan as the dialect hint to the Gemini chunk fallback.
- Changed OpenAI batch transcription default from gpt-4o-transcribe-diarize to gpt-4o-transcribe and strengthened the Singapore family-recipe dialect prompt.

Files touched:

- app/src/components/capture/ConversationCapture.tsx
- app/src/app/api/capture/transcribe-whisper/route.ts
- app/src/lib/changelog.ts

Checks:

- Targeted npx eslint passed for ConversationCapture and transcribe-whisper route.
- git diff --check passed.
- npm run build passed from app/.

Follow-ups:

- Human-test live conversation capture on production with Hokkien speech after deploy.
- If OpenAI Realtime remains unavailable, inspect runtime logs for /api/capture/realtime-transcription immediately after a test attempt.
- Consider adding an explicit dialect selector before recording instead of hard-coding Hokkien for the pilot path.


### 2026-06-20 - Roadmap: nutrition estimates and tracker export

Changed/decided:

- Added medium-term roadmap item for opt-in recipe nutrition estimates from ingredients, quantities, servings/yield, and cooking method.
- Roadmap frames calories/macros as estimates with explicit assumptions and uncertainty, especially for Singapore family dishes with shared portions, sauces, braises, soups, frying oil, and agak-agak quantities.
- Export sequencing: Mychelin-owned nutrition summary and CSV/copyable meal log first; evaluate Apple HealthKit and Android Health Connect for native nutrition writes; direct MyFitnessPal integration remains partner/API-dependent unless a supported public write API is confirmed.
- Reaffirmed that nutrition should stay separate from Mychelin's heritage/cookability quality signals.

Files touched:

- ROADMAP.md
- MEMORY.md

Checks:

- `git diff --check` passed; targeted eslint passed for ConversationCapture; `npm run build` passed from app/.


### 2026-06-20 - Conversation transcription reliability fix

Changed/decided:

- Fixed underlying conversation transcription failure mode where silent/near-silent MediaRecorder chunks were still sent to transcription providers and could surface as repeated OpenAI transcription failures.
- Added client-side speech gating using the existing audio meter: chunks are uploaded only if meaningful microphone energy was detected during that chunk.
- Added server-side tolerance for OpenAI empty/silent/undecodable audio errors by returning an empty transcript instead of a 502 for benign audio chunks.
- Kept the provider chain intact: Gemini dialect chunk transcription first, OpenAI fallback second, browser/realtime live captions as available.

Files touched:

- app/src/components/capture/ConversationCapture.tsx
- app/src/app/api/capture/transcribe-whisper/route.ts
- app/src/lib/changelog.ts

Checks:

- Targeted npx eslint passed for ConversationCapture and transcribe-whisper route.
- git diff --check passed.
- npm run build passed from app/.

Follow-ups:

- Production test: click Record, wait silently for one chunk, then speak Hokkien for at least 8-10 seconds. Expected: no repeated OpenAI transcription failed errors; transcript should appear from browser captions or AI chunks.
- If transcript still does not appear while speech is detected, pull production logs immediately for /api/capture/transcribe-chunk and /api/capture/transcribe-whisper.


### 2026-06-22 - Quick capture modal polish

Changed/decided:

- Fixed Quick capture desktop modal shell so rounded top/bottom corners are clipped by the modal container instead of being visually overwritten by inner panels.
- Constrained desktop modal height and widened the review surface to 2xl so parsed recipe review has a stable viewport.
- Made the shared capture review footer sticky/shrink-safe so Save reviewed recipe remains visible after parsing instead of falling below the viewport.

Files touched:

- app/src/components/capture/PasteRecipeModal.tsx
- app/src/components/capture/RecipeCaptureReview.tsx
- app/src/lib/changelog.ts

Checks:

- Targeted npx eslint passed for PasteRecipeModal and RecipeCaptureReview.
- git diff --check passed.
- npm run build passed from app/.


### 2026-07-07 - Profile page cleanup

Changed/decided:

- Profile changelog now shows the latest three updates by default, with older updates behind a View more button that can be collapsed again.
- Cooking rhythm and Pilot loop cards are collapsed by default and use stronger headers so Profile is easier to scan.
- Hidden currently unused preference fields: favorite cuisines, dietary restrictions, cooking skill level, and household size.

Files touched:

- app/src/components/profile/ProfileView.tsx
- app/src/components/pilot/PilotChecklistPanel.tsx
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- `npx eslint src/components/profile/ProfileView.tsx src/components/pilot/PilotChecklistPanel.tsx` passed.
- `npm run build` passed from app/.


### 2026-07-07 - Recipe editing polish

Changed/decided:

- Log version / cook-along closeness now uses the shared half-star rating control.
- Half-star rating labels now align to the width of the star row instead of stretching across their parent container.
- Ingredient rows now stack fields on mobile, giving ingredient names full width before quantity/unit and action controls.
- Product note: desktop is currently a mobile-first PWA layout widened with a persistent sidebar. This is acceptable for MVP consistency, but a later desktop workspace should use a wider recipe canvas and persistent secondary panels for ingredients, steps, attempts, and versions.

Files touched:

- app/src/components/recipes/HalfStarRating.tsx
- app/src/components/recipes/IngredientList.tsx
- app/src/components/versions/CookAlongCapture.tsx
- app/src/lib/changelog.ts
- MEMORY.md

Checks:

- `npx eslint src/components/recipes/HalfStarRating.tsx src/components/versions/CookAlongCapture.tsx src/components/recipes/IngredientList.tsx` passed.
- `npm run build` passed from app/.

## 2026-07-08 - Attempts, versions, cook difficulty, and step amount cues

- Clarified the product model in UI: `Log cook` now creates an attempt directly, with explicit `Attempt only` vs `Attempt + version` save choices. Version creation no longer reads as the default outcome of logging a cook.
- Added attempt creation support to `POST /api/recipes/:id/versions` only when `createAttempt` is explicitly requested, and kept direct `POST /api/recipes/:id/attempts` for attempt-only logs.
- Cook-with-me completion now asks `How hard was this session?` and uses a 1-5 emoji difficulty scale; attempts/activity labels now read `Difficulty` instead of `Ease`.
- Added read-only ingredient amount hints under matched steps in recipe steps, single-dish Cook with Me, and multi-dish Cook with Me. Recipe title input now uses the app sans styling instead of the editorial serif.
- Fixed activity grouping to use the actual attempt cooked date rather than the meal-plan scheduled date.
- Updated `ROADMAP.md` with the next slice: structured Cook with Me ingredient/step/heat/timer edits, next-time edits that can become candidate versions, and explicit Edit/Save mode on recipe core sections.
- Validation: targeted `npx eslint` passed with existing `<img>` warnings only; `npm run build` passed; `git diff --check` passed.
- Follow-up: Cook with Me still has free-text change/next-time notes in the session itself; the structured editor is intentionally roadmaped rather than partially patched.

## 2026-07-08 - Definitive sharing and private next tries

- Added a definitive shared-recipe DTO and rewired public share APIs so shared recipes expose only whitelisted definitive recipe fields, not attempts, next tries, private ratings, meal plans, or owner metadata.
- Tightened share creation so public recipe links are owner-controlled, while shared book recipe details validate membership through direct and join-table book links.
- Added recipe_next_tries schema/migration/ensure-schema support plus APIs to save, dismiss, and promote a private next try into a version; promotion now requires recipe owner/editor permission.
- Recipe attempt history can save next-time notes as a private next try; recipe pages show the active next try with promote, promote-and-set-definitive, and discard actions.
- Updated ROADMAP.md and in-app changelog for the private next try / definitive sharing model.
- Validation: targeted eslint passed with existing img/savedId warnings; npm run build passed; git diff --check passed. npm run smoke:privacy was blocked by existing local Edge signup/bcrypt setImmediate failure before reaching privacy assertions.

## 2026-07-08 - Recipe read mode and structured Cook With Me snapshots

- Existing recipe pages now open in reading mode, with core title/photos/ingredients/steps locked until the user taps Edit recipe; new, draft, and empty recipes still open editable.
- Added Save and lock to flush editable fields and return the recipe page to reading mode.
- Ingredient, step, title, and photo components now have read-only display paths for the locked recipe view.
- Cook With Me now keeps a structured this-cook snapshot separate from the definitive recipe: users can edit the current step text, heat, timer reference, and matched ingredient quantities/names while cooking.
- Cook With Me completion can save a private next-try draft with editable ingredients and steps via the existing /next-try API, without promoting it to a version or changing the definitive recipe.
- Updated ROADMAP.md and the in-app changelog for this edit/save and structured cook-change slice.
- Validation: targeted eslint passed with existing img warnings; npm run build passed; git diff --check passed.

## 2026-07-08 - Recipe page read-mode and ingredient layout fixes

- Fixed recipe edit-mode seeding so contentful existing recipes open in reading mode; only just-created recipes and truly empty drafts auto-open editable.
- Moved the photo section above the recipe title so the recipe page starts with a visual header image.
- Tightened editable ingredient row layout so ingredient, quantity, unit, approximate toggle, and delete remain on one row.
- Improved step ingredient matching with simple singular/plural token variants, e.g. red onion can match onion/onions in step text.
- Validation: targeted eslint passed with existing img warnings; npm run build passed; git diff --check passed.

## 2026-07-08 - Recipe cover header cleanup

- Changed the recipe page masthead so recipe photos render as a cover-style header rather than a contained photo card.
- Moved the recipe name into the cover header and made the title component support a dedicated cover variant.
- Demoted reading/editing and save controls into compact header actions; save status now appears only while editing.
- Files touched: app/src/components/recipes/RecipeView.tsx, app/src/components/recipes/PhotoUploadSection.tsx, app/src/components/recipes/RecipeTitleCard.tsx, app/src/components/recipes/RecipeSaveStatus.tsx, app/src/lib/changelog.ts, MEMORY.md.
- Validation: targeted eslint passed with existing img warnings; npm run build passed.

## 2026-07-08 - Privacy access-control hardening

- Tightened definitive recipe mutation routes so book viewers can read intended shared recipes but cannot edit the recipe, ingredients, instructions, photos, recordings, versions, definitive version, or promote attempts into shared versions.
- Changed recipe creation with a bookId to require owner/editor membership rather than any book membership.
- Expanded the two-user privacy smoke test to cover shared-book viewer permissions, activity, inventory, shopping-list, preferences, notifications, pilot feedback, admin-only routes, and production cleanup of synthetic users.
- Added signup-rate-limit resilience to the smoke script: when production signup throttles synthetic users, the script seeds them directly in Turso and still verifies login through the app.
- Files touched: app/src/app/api/recipes/route.ts, recipe mutation routes under app/src/app/api/recipes/[id]/, app/scripts/privacy-smoke.mjs, app/src/lib/changelog.ts, MEMORY.md.
- Validation: node --check privacy-smoke passed; targeted npx eslint passed; npm run build passed; git diff --check passed; production deploy aliased to mychelin-sg.vercel.app; production privacy smoke passed 85 assertions and deleted synthetic privacy-smoke users.

## 2026-07-09 - Step ingredient amount matching fix

- Fixed the shared step ingredient matcher so generic single-token mentions such as oil do not also match longer ingredients such as sesame oil.
- Preserved explicit longer matches: sesame oil shows when the step says sesame oil, and both oil and sesame oil show when both are separately mentioned.
- Files touched: app/src/lib/step-ingredient-amounts.ts, app/src/lib/changelog.ts, MEMORY.md.
- Validation: direct npx tsx matcher checks passed for oil/sesame oil/red onion cases; targeted npx eslint passed; npm run build passed.

## 2026-07-09 - Mela competitor discovery note

- Captured B's Mela analysis as product-discovery input: Mela wedge is not generic recipe storage, but polished capture from anywhere plus a clean Apple-native cooking workflow.
- Roadmap implication: Mychelin should borrow the ingestion/cooking-flow lesson without copying Apple-native/RSS features wholesale for MVP.
- Mychelin differentiation remains Singapore family/dialect conversation capture, provenance, agak-agak uncertainty, attempts/next-try/version/definitive workflow, meal planning, shopping, and Cook with Me.
- RSS/blog inboxes, Paprika-style imports, and native ecosystem parity are parked behind pilot evidence; near-term focus stays on conversation capture, URL import, OCR/photo scan, manual scratchpad, PWA calendar/notification/shopping equivalents, and cooking-mode reliability.
- Checks: git diff --check passed for this docs-only update.

## 2026-07-09 - Recipe photo upload progress

- Added visible recipe photo upload progress for cover/photo uploads, including file name, percent when available, and an indeterminate fallback while the request is processing.
- Switched the recipe photo upload client request from fetch to XMLHttpRequest so the browser can report upload progress without changing the existing Edge API route or access checks.
- Updated the in-app changelog.
- Validation: targeted npx eslint passed with existing <img> warnings; npm run build passed; git diff --check passed.
- Deploy note: not deployed automatically because the worktree still contains unrelated dirty files outside this upload-progress change.

## 2026-07-09 - Ingredient editor readability

- Improved recipe ingredient edit-mode readability: ingredient names now get a full-width primary field on mobile, while quantity/unit/agak/delete controls sit together on the next row.
- Desktop edit rows remain compact but use clearer white input surfaces, stronger text contrast, and stable action controls.
- Updated the in-app changelog.
- Validation: targeted npx eslint passed; npm run build passed; git diff --check passed.
- Deploy note: not deployed automatically because the worktree still contains unrelated dirty files outside this ingredient-readability change.

## 2026-07-09 - Recipe detail cleanup

- Reduced Versions/Refinement header clutter and kept Cook with me / Log cook CTAs side by side on mobile.
- Flattened attempt card date/rating layout and made Save as next try / Promote actions read more clearly as buttons.
- Updated read-only ingredient amount display so missing units show as units and approximate ingredients without quantity text show agak-agak.
- Removed the redundant Recipe name label from the cover-title header.
- Made the cover image open the photo gallery and added a scrollable thumbnail strip inside the cover photo viewer.
- Updated the in-app changelog.
- Validation: targeted npx eslint passed with existing <img> warnings; npm run build passed; git diff --check passed.
- Deploy note: not deployed automatically because the worktree still contains unrelated dirty files outside this recipe-detail cleanup.

## 2026-07-09 - Ingredient prep-note editing

- Confirmed ingredient parse/import details can live in quantityText or notes; the API already accepts updates for both fields.
- Added editable Prep note fields to ingredient edit mode so parsed details such as cut into quarters, cut into thick batons, minced, or optional can be corrected/removed.
- Added an Amount text edit field when a precise ingredient still has parsed quantityText, so hidden imported amount text can be cleared.
- Updated the in-app changelog.
- Validation: targeted npx eslint passed; npm run build passed; git diff --check passed.

## 2026-07-09 - Create Recipe Entry-Point IA Cleanup
- Collapsed duplicate raw-text creation paths into "Write or paste recipe" across sidebar, mobile FAB, onboarding, and empty-draft recipe CTAs.
- Kept "Import from link" as the URL/video route, with Link/Text tabs inside the import modal for fallback when extraction is blocked.
- Added empty-draft support for the scratchpad parser so it can PATCH the current draft instead of creating a second recipe.
- Updated in-app changelog copy. Validation: targeted npx eslint passed with existing img warnings; npm run build passed; git diff --check passed.

## 2026-07-09 - Production Deploy: Create Recipe Entry-Point Cleanup
- Deployed current create-recipe entry-point IA cleanup to production with `npx vercel --prod` from repo root.
- Vercel deployment: `dpl_8zy8JyPZqoKaURbgKYb6rk5knRYe`, generated URL `https://mychelin-ggmw5ic7z-brianylms-projects.vercel.app`.
- Alias confirmed on `https://mychelin-sg.vercel.app`; production inspect shows status Ready.
- Smoke checks: `curl -I https://mychelin-sg.vercel.app` returned HTTP 200; `curl -I https://mychelin-sg.vercel.app/app` returned HTTP 200.
- Note: Vercel CLI exited with `Error: Not authorized` after deploy output, but `vercel inspect` confirmed the deployment is Ready and aliased to production.

## 2026-07-10 - Recipe Parser Bullets, Save Flow, and Private Planning Flags
- Parser: expanded list-prefix cleanup for hyphens, Unicode bullets/dashes, and numbered prefixes in manual scratchpad and ingredient paste-list parsing.
- Parser: likely section headers inside pasted recipes are skipped without switching out of the active ingredient/step mode, so steps after mid-method headers continue parsing.
- Recipe edit flow: removed the separate Save now button from RecipeSaveStatus; edit mode now has quiet 30s autosave plus Save and lock as the main explicit CTA.
- Planning flags: added per-user recipe_flags table, runtime ensure helper, migration 0027_recipe_flags.sql, API/store wiring, recipe header/card flag UI, and meal-planner flag-first prioritization. New recipes default to the New flag; Try soon is manual.
- Validation: parser smoke test passed; targeted npx eslint passed with existing img warnings; npx tsc --noEmit passed; npm run build passed; git diff --check passed.

## 2026-07-10 - Recipe Flag Label Tweak
- Changed the visible newly_added recipe flag label to New while keeping the stored key stable as newly_added.
- Note: recipe flag options are currently centralized in `app/src/lib/recipe-flags.ts`; there is no user-facing flag customization screen yet.


## 2026-07-19 - Hallmark UI system and first uplift

- Installed the official Nutlope Hallmark skill at `/home/cluser/.codex/skills/hallmark` and added `DESIGN.md`, Hallmark preflight/log metadata, and a validated repo-local `.codex/skills/mychelin-ui` playbook.
- Kept Tailwind and native CSS variables as the implementation layer. Borrowed SGDS token/accessibility/documentation structure without adding `@govtechsg/sgds`, Bootstrap/Sass assumptions, government branding, or a second runtime design system.
- Added shared spacing, motion, z-index, accent-ink, and stronger-muted tokens; solidified the warm paper canvas; added global focus-visible and reduced-motion behavior; clipped accidental horizontal overflow; and removed the undeclared Satoshi fallback.
- Reworked the landing process section from three equal cards into a divider-led sequence, replaced the fake phone/card-stack carousel with unframed product evidence and explicit controls, optimized the hero through `next/image`, improved low-contrast footer/label text, and removed decorative landing chrome.
- Flattened nested Create recipe cards in the sidebar and changed the fresh-recipe entry choices into a one-tap task list, with Write or paste recipe first as the common route.
- Deliberately did not install SGDS runtime, Zenas, or Epicure as UI dependencies. Impeccable CLI and Chrome DevTools MCP were not executed because their third-party npm launchers require explicit approval to access local environment/browser data; Hallmark already covers the immediate anti-slop audit need.
- Remaining UI/performance follow-ups: scope the global Radix Themes stylesheet away from public pages, and audit the older recipe-library card/gradient/transition patterns as a separate low-risk slice.
- Files touched for this uplift: `DESIGN.md`, `.hallmark/`, `.codex/skills/mychelin-ui/`, `app/src/app/globals.css`, `app/src/components/LandingPage.tsx`, `app/src/components/layout/sidebar/SidebarToolbar.tsx`, `app/src/components/recipes/RecipeView.tsx`, and `MEMORY.md`.
- Validation: repo skill validator passed; targeted ESLint passed with zero errors and three pre-existing raw-`img` warnings in RecipeView; `npx tsc --noEmit` passed; production build completed; `git diff --check` passed; headless Chrome visual checks passed at 320, 375, 390, 414, 768, and 1440px with no horizontal overflow.
- Deploy note: not deployed; local dev verification only.

## 2026-07-19 - Full Mychelin kitchen workbench UI uplift

- Established commit `7465297` (`chore: checkpoint current Mychelin product state`) as the pre-uplift rollback point.
- Extended the Hallmark/Agrippa design-system work across the active product: shared Button/PageHeader/SectionHeader/Skeleton/CollapsibleSection/FilterBar patterns; solid global header; persistent desktop sidebar; common mobile drawer and five-part bottom navigation; one-tap Create recipe routes; and semantic canvas, focus, reduced-motion, and zero-letter-spacing rules.
- Reworked Library and Books into scannable record rows with title/ingredient/cuisine/note search, visible filters/sorts, flags, last-cooked evidence, and calmer recipe reading/editing hierarchy.
- Flattened capture/import/conversation, Cook with me, multi-dish timers, attempts/versions, Activity, Planner, Shopping, Fridge, onboarding, Profile, pilot feedback, and Admin Analytics into divider-led operational layouts with kitchen-friendly controls.
- Standardized active auth/reset, search, sharing, calendar, book, Add to book, Log cook, version comparison/details, and suggested-refinement dialogs with solid surfaces, Lucide controls, 44px actions, labels, and visible focus. Existing permissions, autosave, capture, timer, and version behavior were preserved.
- Improved recipe editor ergonomics: 44px ingredient/step controls, Lucide drag handle, same-row desktop ingredient editing, clearer mobile measurement fields, and mobile-safe rating rows.
- Screenshot-driven landing corrections preserve both cooks at tablet width and keep the complete hero plus next-section hint visible on a 320x568 short phone. Service-worker cache advanced from `mychelin-v11` to `mychelin-v12`.
- Updated the in-app changelog, `app/UI-SYSTEM-AUDIT.md` implementation status, and ROADMAP mobile-PWA progress.
- Validation passed: full `npm run lint`, `npx tsc --noEmit`, final `npm run build`, `node --check public/sw.js`, and `git diff --check`.
- Temporary Playwright Chromium visual checks passed for landing at 320x568, 375x812, 414x896, 768x1024, and 1440x900, plus auth at 320x568, 375x812, 768x1024, and 1440x900. Sharp dimension/entropy checks confirmed every frame was nonblank. Authenticated synthetic-data checks also covered Library at 320x640, 375x812, 414x896, and 768x1024 plus recipe detail at 375x812 and 1440x1000; those captures caught and verified a tablet list breakpoint fix, removal of the duplicate Library FAB, and the shorter mobile Shop label. The synthetic QA account and cascaded records were removed afterward (0 remaining).
- `npm run smoke:privacy` could not reach its assertions locally because the documented Edge-runtime `bcryptjs` `setImmediate` limitation makes local email signup return 500. No auth/API code changed in this uplift.
- Production deployment `dpl_AdDre3cvWJ5jCyZbumsJafvGZhFc` reached Ready and was aliased to `https://mychelin-sg.vercel.app`; the deployed product commit is `ce06587`. The live root returned HTTP 200.
- Production `smoke:privacy` passed every isolation assertion across private/shared recipes, books, photos, attempts, versions, meal plans, shopping, inventory, user preferences, notifications, activity, pilot data, and admin gating. Production `smoke:pilot` passed all 42 core-loop assertions from capture through planning, shopping, cooking, version promotion, and feedback. Synthetic `privacy-smoke-*`, `pilot-smoke-*`, and UI-audit users were removed and verified at 0 remaining.
- Follow-ups: pilot-test the refreshed workflows with real users, consider a centralized focus-trapped Dialog/WorkflowDialog only after pilot feedback, and measure Radix Themes public-page bundle cost before changing runtime dependencies.

## 2026-07-19 - Production UI uplift rollback

- B reported that the broad workbench uplift looked worse and made the app feel slower and less stable. The release changed 54 files in one pass and visually verified only landing, auth, Library, and recipe detail; API smoke tests did not cover the other changed UI workflows.
- Identified a concrete performance regression: the global recipe store switched from `/api/recipes` to `/api/recipes?planner=1`, adding ingredient and last-cooked aggregation work to initial app loading. The persistent sidebar also reduced usable width and introduced another Books request across every app view.
- Rolled the `mychelin-sg.vercel.app` production alias back from deployment `dpl_AdDre3cvWJ5jCyZbumsJafvGZhFc` to the prior Ready deployment `dpl_AwWumTMyaKuMJDB9WUBSNijx7ku3` from 2026-07-10. Vercel inspection confirmed the alias and the live root returned HTTP 200.
- Reverted product commit `ce06587` in Git while retaining this audit trail. No schema or user-data rollback was involved.
- Production privacy smoke completed against the restored deployment. The subsequent pilot smoke was blocked by the expected signup rate limiter after the privacy run; do not bypass that safeguard.
- Next UI work must be delivered in small preview-tested slices with per-surface interaction and request-timing gates. Conversation-capture implementation remains paused until the restored UI is confirmed.

### Repository alignment after rollback

- Restored app/src/app/globals.css and app/src/components/LandingPage.tsx exactly to commit 34471a0, removing the earlier July 19 Hallmark runtime styling that had never shipped before the broad uplift.
- Returned the Create recipe sidebar and empty-recipe entry points to the earlier compact card treatment while preserving the newer Write or paste recipe, Import from link, Live conversation, and Ask Mychelin behavior. Recipe flags and the 30-second autosave / Save and lock flow remain intact.
- Validation: focused ESLint passed with zero errors and four existing raw-img warnings; npx tsc --noEmit passed; npm run build passed; git diff --check passed. Full-repository ESLint still reports 35 pre-existing errors in untouched legacy files and is not a clean baseline gate.
- Production alias inspection still resolves mychelin-sg.vercel.app to Ready deployment dpl_AwWumTMyaKuMJDB9WUBSNijx7ku3; live root returned HTTP 200. Synthetic privacy-smoke-*, pilot-smoke-*, and ui-audit-* account count was verified at 0.

## 2026-07-19 - UI uplift design lock and Phase 0 baseline

- B approved preserving the current font roles, rounded navigation, dark active-tab pills, restrained corner system, warm paper/white/burgundy surfaces, object-level cards, current landing composition, and minimal motion.
- Created and pushed the isolated `ui-uplift` branch. Configured a separate branch-scoped Preview JWT secret; production auth credentials were not reused.
- Established authenticated staging at `https://mychelin-ui-uplift.vercel.app` on deployment `dpl_HckhkTdL5BBdxLfEre5WXsEWHZbd`. Password signup/session checks passed and synthetic users were removed.
- Production Lighthouse baseline: mobile performance 59, accessibility 89, LCP 9.6s, TBT 610ms, transfer 2,825 KiB; desktop performance 94, accessibility 85, LCP 1.6s. Mobile LCP is dominated by the raw hero image.
- Authenticated production API warm medians were roughly 291-468ms, while several independent routes showed 3.8-5.6s cold samples. Future phases must avoid hidden-view eager requests.
- Added `app/UI-BASELINE.md` and marked the original broad sequence in `app/UI-SYSTEM-AUDIT.md` as superseded. No runtime UI code changed.

## 2026-07-19 - UI uplift Phase 1 landing performance and accessibility

- Kept the approved landing composition intact while replacing the raw hero image with responsive `next/image` delivery, restoring browser zoom, making carousel targets 44px, hiding inactive carousel content from assistive technology, and correcting measured footer/carousel contrast failures.
- Deployed the isolated `ui-uplift` branch to `https://mychelin-ui-uplift.vercel.app` on deployment `dpl_22MoWzajmg2zWNRdbJ16fAq6J1yK`. Production was not changed and remains pinned to July 10 deployment `dpl_AwWumTMyaKuMJDB9WUBSNijx7ku3`.
- Lighthouse mobile improved from performance 59 / accessibility 89 / LCP 9.6s / transfer 2,825 KiB to 74 / 100 / 4.0s / 462 KiB. Desktop improved from performance 94 / accessibility 85 / LCP 1.6s to 99 / 100 / 0.8s.
- Responsive comparisons at 320x568, 375x812, 414x896, 768x1024, and 1440x900 showed no structural composition change. Focused ESLint, TypeScript, production build, `git diff --check`, and deployed password login/session smoke passed.
- Signup smoke later met the intended signup rate limit after repeated probes; a directly seeded synthetic user then verified login and `/api/auth/me` at 200/200. All synthetic test users were deleted and verified at zero.
- Follow-up: do not scope out global Radix CSS or trim shared JavaScript until the owning authenticated surfaces are in phase and can be regression-tested together.

## 2026-07-19 - UI uplift Phase 2 authenticated shell and navigation

- Refined only the authenticated shell: preserved the approved rounded Mychelin header, fonts, warm paper/white/burgundy palette, and dark active-tab pills while replacing translucent blur with faster solid surfaces and restrained shadows.
- Renamed the primary Recipes destination to Library, standardized header and desktop-nav controls at 44px, kept the five-part mobile bottom nav at 64px, and collapsed the tablet wordmark to the tree mark so labeled navigation fits without wrapping or a stray hamburger.
- Made the mobile Library drawer keyboard-safe: focus moves to its close control, Escape closes it, focus returns to the opener, body scroll is locked while open, and hidden drawer controls are not interactive.
- Stopped mounting the mobile-only RecipeSidebar on unrelated closed views. Production-mode QA measured zero hidden `/api/books` requests after navigating to Activity; explicitly opening Library from Activity correctly triggered one Books request.
- Scoped focus-visible and reduced-motion behavior to `.mychelin-app-shell`; removed shell/FAB backdrop blur and replaced the hand-drawn FAB icon with Lucide while preserving the existing create-recipe routes.
- Commit `ae0f192` deployed Ready to Preview `dpl_CvwiBgYXAzy9HeZGgBhdJV1BCcQd` at `https://mychelin-ui-uplift.vercel.app`. Production was not changed and remains Ready on July 10 deployment `dpl_AwWumTMyaKuMJDB9WUBSNijx7ku3`.
- Preview QA passed password login and `/api/auth/me` at 200/200. Browser checks at 320x568, 375x812, 414x896, 768x1024, and 1440x900 found zero horizontal overflow, no page/console errors, correct mobile/desktop breakpoints, 44px-or-larger shell targets, visible 2px keyboard focus, and working drawer focus/Escape return.
- Focused ESLint, `npx tsc --noEmit`, `npm run build`, and `git diff --check` passed. Vercel also completed its production-mode Preview build successfully.
- Synthetic QA cleanup removed one test user and three recipes; users, recipes, and related usage events were verified at zero remaining.
- Phase 3 first follow-up: fix the pre-existing cramped/clipped New action in the narrow-mobile Library header, then audit Library list/card hierarchy without broadening the accepted shell phase.

## 2026-07-19 - UI uplift Phase 3 Library staging candidate

- Refined only the Library surface: made `Add recipe` explicit and fully visible at 320px, kept Surprise as the secondary action, tightened recipe cards into stable solid records, and retained the existing fonts, flags, warm palette, and object-level card model.
- Reframed Books as a secondary compact section, removed the duplicate oversized New Book tile, and kept Create book as the single secondary action. Book detail now uses the same recipe record treatment and 44px back/share/add controls.
- Reworked sidebar recipe rows as semantic controls with persistent mobile Cook/options actions, long-title truncation, ingredient-match evidence, 44px section/book controls, and reliable drawer focus handoff.
- Reworked global recipe search as a focus-trapped solid dialog with body-scroll lock, Escape/focus return, abortable debounced requests, skeleton loading, explicit error state, and a layer above the mobile create FAB.
- Deduplicated `/api/books` through a user-scoped React Query key shared by Library and sidebar. Removed eager fetching of every book's recipes; a book recipe request now occurs only when that book is opened.
- Commit `15a9f0c` deployed Ready to Preview `dpl_5V5knsGYBTKG8JnYK4XWvDySw6Uu` at `https://mychelin-ui-uplift.vercel.app`. Production was not changed and remains on July 10 deployment `dpl_AwWumTMyaKuMJDB9WUBSNijx7ku3`.
- Local and deployed authenticated browser checks passed at 320x568, 375x812, 414x896, 768x1024, and 1440x900: zero horizontal overflow or console errors; 44px mobile controls; correct drawer/search focus return; ingredient evidence; one initial Books request; zero eager book-recipe requests; and one book-recipe request after explicit open.
- Focused ESLint passed with zero errors and three raw-`img` optimization warnings; `npx tsc --noEmit`, `npm run build`, and `git diff --check` passed. A corrupt ignored `.next/dev` declaration created during concurrent dev/type checking was isolated under `/tmp` before standalone TypeScript was rerun.
- Synthetic staging QA cleanup was verified at zero remaining users, recipes, books, ingredients, flags, memberships, and usage events.
- Next phase after B accepts this staging candidate: recipe reading/editing hierarchy, kept separate from Library so it remains independently reversible.

## 2026-07-21 - Meal plan randomisation packet refreshed after UI uplift staging

- Reframed the meal-plan randomisation/blockout idea against the current shipped/staged baseline: production remains pinned to the restored July 10 deployment, the broad July 19 workbench uplift remains rolled back, and `ui-uplift` Phases 1-3 are staged only.
- Added `docs/work-packets/meal-plan-randomisation.md` as the next Planner implementation packet: timeframe-aware randomisation for slot/day/week/month, explicit open/locked/blocked/eating-out slot states, pre-randomise review for multi-slot scopes, simple recipe weighting using flags/last-cooked evidence, and preservation of shopping-list/calendar/cook-from-plan behavior.
- Next step: B product review. If accepted, implement as a small Planner-only preview slice with schema/user-isolation checks before any production deploy.

## 2026-07-22 - UI uplift next-phases proposal and Slice A token/primitive foundation

- Added `docs/work-packets/ui-uplift-next-phases.md`: full-repo UI enhancement proposal sequenced as Slice A (token/primitive foundation) → B (Phase 4 recipe detail hierarchy) → C (planner + randomisation) → D (capture flows) → E (operational surfaces) → F (deferred watch list). Awaiting B review/sequencing against the meal-plan packet and Phase 3 acceptance.
- Slice A implemented on `ui-uplift`: exposed the full `--ui-*` token set through `@theme inline` in `app/src/app/globals.css` (border-strong, accent-muted, action/action-hover/action-text, focus/focus-soft, success/warning/danger/info + -soft variants); removed the stale undeclared `"Satoshi"` font fallback from the landing-content stack.
- Token-ized shared primitives with no intended visual change: `Alert.tsx` (semantic tone tokens), `CollapsibleSection.tsx`, `Combobox.tsx`, and the `RecipeResultRow.tsx` badge now consume `ui-*` tokens instead of hardcoded Tailwind palette colors and `#800020`/`neutral-*` literals.
- Added `components/ui/IconButton.tsx` (44px targets, required `aria-label`, secondary/tertiary/quiet/danger variants, loading/disabled states) and `components/ui/Dialog.tsx` (solid overlay shell, focus trap with return, Escape close, body scroll lock, labelled header/footer, mobile full-height option). Exported both from `components/ui/index.ts`; nothing adopts them yet, so zero regression risk.
- Verified the body radial-gradient only shows on the public landing page: `.mychelin-app-shell` paints solid `--ui-bg` over it on all authenticated screens, so no scoping change was needed.
- Validation: focused ESLint passed with zero errors; `npx tsc --noEmit` passed; production build passed; `git diff --check` passed.
- Preview deployment `dpl_MnsP7NE2821VsUdN6nuuBc2xhiaX` reached Ready and the stable staging alias `https://mychelin-ui-uplift.vercel.app` was re-pointed to it (it had still been on the 3-day-old Phase 3 deployment). Production untouched — `mychelin-sg.vercel.app` remains on the July 10 deployment. Both aliases returned HTTP 200.
- Changes are uncommitted on `ui-uplift` pending B's review; commit on request.
- Follow-ups: B reviews the proposal; Phase 3 acceptance still gates Slice B; conversation-capture work remains paused until B confirms the staged UI.

## 2026-07-22 - Phase 3 sidebar token-ization and Slice B attempt-salience revision

- Reviewed the staged Phase 3 Library surfaces against the landing page's burgundy/warm-paper token language. The serif "Library" title, warm `rgba(60,43,25,…)` shadows, and burgundy tints were already aligned; the sidebar files still hardcoded theme values.
- Token-ized Phase 3 surfaces with no intended visual change (all replaced literals already equal the token values): 28 `#800020` sites in `RecipeSidebar.tsx`, 8 in `SidebarToolbar.tsx`, `text-[#521224]` → `text-accent-dark` in `RecipeListItem.tsx`, plus all `neutral-*`/`stone-*` text and border colors in the four sidebar files now use `ui-accent`, `ui-text`, `ui-muted`, `ui-border`, and `ui-surface-*` tokens.
- Fixed the last stale `"Satoshi"` reference: `LandingPage.tsx` root div had an inline `fontFamily: "'Satoshi', system-ui, sans-serif"` that the globals.css fix did not cover. Satoshi no longer appears anywhere in `app/src`.
- Left for Slice B: migrating the hand-rolled `RecipeSearchModal` shell onto the new `Dialog` primitive (grouped with the recipe-page dialog standardization), and `RecipeLibraryCard` (already token-ized).
- Updated `docs/work-packets/ui-uplift-next-phases.md` Slice B per B's feedback: attempts and next-try notes are the improvement loop and must stay salient — active next try visible near the recipe top, attempt history directly reachable (not collapsed), one-tap promote-to-version, and Cook With Me surfaces the active next-try at session start. Only heritage metadata and ratings move into progressive disclosure.
- Validation: focused ESLint passed with zero errors (one pre-existing raw-`img` warning in `RecipeListItem.tsx`); `npx tsc --noEmit` passed; production build passed; `git diff --check` passed.

## 2026-07-22 - Meal-plan randomisation packet tightened for product review

- Improved `docs/work-packets/meal-plan-randomisation.md` with concrete implementation guidance: proposed data model (add `state` to `meal_plans`, nullable `recipe_id`, default existing rows to `locked`), exact API surface (`POST /api/meal-plans/randomise`), recipe scoring algorithm, file starting points, UI placement, a 10-step smoke-test scenario, and expanded product-trap checks.
- Marked all open implementation questions as "proposed defaults for B confirmation" rather than unresolved.
- No code change; document-only. Validation: `git diff --check` passed.

## 2026-07-22 - Meal-plan randomisation packet rev 3

- Second tightening pass on `docs/work-packets/meal-plan-randomisation.md`: fixed a heading swallowed during the Starting points insertion; added undo mechanics (implicit-open slots, randomise creates rows, undo = batch delete of created rows, no server undo log), skip-clears-recipe decision, scope = currently viewed planner range, double-submit protection, one-request/one-batch-insert performance gate, `meal_plan_randomised` usage event with sanitized properties, changelog convention, and aria-live/state-not-color-alone accessibility notes.
- No code change; document-only. Validation: `git diff --check` passed.

## 2026-07-22 - Slice B recipe detail hierarchy (staging candidate)

- B accepted Phase 3; Slice B proceeded per `docs/work-packets/ui-uplift-next-phases.md` with the attempt-salience revision.
- Re-hierarchied `RecipeView.tsx`: Attempts & versions (Cook with me / Log cook actions, AttemptHistory, VersionTimeline) now sits directly after core recipe steps, before the collapsed Library info and Heritage tiers. NextTryPanel remains directly under the cover header.
- Cook With Me now surfaces the active private next try at session start: dismissible banner with the saved notes plus ingredient/step tweak counts, so last cook's improvement plan shapes the current session.
- Token-ized RecipeView end to end: all `#800020`/`#17131f`/`#521224`/`#241017`/`neutral-*`/`amber-*`/`red-*` literals replaced with `ui-*` tokens (NextTryPanel amber → warning palette, flag badges, empty-state CTAs, source-URL strip, share/delete rows). Intentional `#f7c86a` Cook With Me accent and `#fff7e8` hover tint retained.
- Deleted dead `capture/RecipeReview.tsx` (285 lines, unimported); `RecipeCaptureReview.tsx` remains the single live review component used by PasteRecipeModal and ConversationCapture.
- Migrated the in-file Surprise-me-by modal onto the new `Dialog` primitive (focus trap, Escape, scroll lock, focus return).
- Validation: focused ESLint passed with zero errors (two pre-existing raw-`img` warnings in RecipeView); `npx tsc --noEmit` passed; production build passed; `git diff --check` passed.

## 2026-07-22 - Landing hero mobile quality fix and attempt card declutter

- B reported the landing hero looked blurrier on mobile after the Phase 1 next/image move. Root cause: `object-fit: cover` on a tall phone viewport shows only a narrow vertical slice of the 2752x1536 original, so the browser upscales that slice; the optimizer's default quality made it worse.
- Generated `public/images/hero-family-table-mobile.jpg` — a 1100x1536 portrait crop around the two cooks (matches the old object-position 84% 44% framing) at JPEG quality 92.
- Hero now uses art direction via `getImageProps` + `<picture>`: portrait crop for viewports under 640px, original wide image for 640px+, `quality: 90` on both. Mobile object-position changed to `center 44%` since the crop already frames the subjects. Responsive `sizes: 100vw` behavior retained; no layout/composition change.
- Decluttered attempt cards in `AttemptHistory.tsx`: rating pills became quiet inline notes, "Saved as a version" replaces the emerald promoted tag, duplicate promote button inside the next-time box removed, Delete demoted from danger-styled to quiet, header copy now explains the model ("every cook is an attempt; keep a note for next time; promote the ones worth keeping into a version"). "Use next time" (was "Save as next try") remains the single emphasized action; Promote to version stays available for all unpromoted attempts as a quiet action.
- Token-ized AttemptHistory as touched (accent/danger/surface tokens).
- Validation: focused ESLint passed with zero errors; `npx tsc --noEmit` passed; production build passed; `git diff --check` passed.

## Loading Animations

`app/src/components/ui/LoadingAnimation.tsx` holds the app's loading animations (hand-drawn inline SVG + CSS keyframes). As of 2026-07-27 the loader picks a **random variant per mount** when no `variant` prop is passed — variants are deliberately NOT tied to actions right now.

The variants were designed with specific processing actions in mind. Keep this mapping for the day we want to tie them back to contexts:

| Variant | Designed for | Default label |
|---|---|---|
| `ignition` | general loading (original wok) | "Firing up the wok..." |
| `hei-burst` | search | "Finding wok hei..." |
| `steamer` | default page loads | "Steaming..." |
| `rolling-dough` | general / form prep | "Rolling things out..." |
| `simmering-pot` | AI draft / thinking waits | "Simmering..." |
| `chopping-board` | URL import / paste extraction | "Chopping things up..." |
| `teh-tarik` | AI draft / brewing | "Pulling the teh tarik..." |
| `satay` | app boot / slow saves | "Fanning the coals..." |
| `rempah` | transcription / conversation capture | "Pounding the rempah..." |

To pin a variant at a call site: `<LoadingAnimation variant="chopping-board" />`.

## Regression Testing

Added 2026-07-27 after a run of prod regressions (Plan nav blocked by a view-switch effect, mobile hero crop cutting off a subject, slow cold-isolate schema migrations).

- **Unit tests**: Vitest in `app/` (`npm test`). Covers `ServingScaler` yield parsing/scaling, the fork-lineage recursive CTE (`src/lib/recipe-lineage.ts`, tested against the old JS walk as reference), and the planner logged-meals merge (`src/lib/planner-logged-meals.ts`).
- **Post-deploy smoke**: `app/scripts/regression-smoke.mjs` (`npm run smoke:regression`) — synthetic user + recipe against the live domain, asserts recipe detail shape, logged cooks in the meal-plans payload, versions endpoint, landing hero; cleans up after itself.
- **Deploy gate**: `npm run deploy` at repo root (`scripts/deploy.sh`) — dirty-tree guard → typecheck → lint → unit tests → build → `vercel --prod` → re-alias `mychelin-sg.vercel.app` → regression smoke. This is THE deploy path; bare `vercel --prod` skips every gate.
- **CI**: `.github/workflows/test.yml` runs typecheck + lint + unit tests + build on every push/PR. No browser E2E yet (deferred).

## Planner Randomize + Block-a-Meal

Added 2026-07-27. Meal planner supports: per-slot dice re-roll, a "Randomize week/month" button (fills empty, unblocked breakfast/lunch/dinner slots — snacks stay manual), and per-slot block ("eating something else") via the `meal_plan_blocks` table. Blocking a slot deletes its plans (which is what keeps blocked slots out of the shopping list — no plans, nothing to buy); planning in a blocked slot lifts the block. Pick weighting (`src/lib/planner-randomize.ts`): try_soon/newly_added flags first, then least-recently-cooked; no repeats until the pool is exhausted. `GET /api/meal-plans` returns `{ plans, attempts, blocks }`.

Updated 2026-07-27 (slice 2): pre-randomise review dialog (`RandomizeReviewDialog`) for day/week/month scopes — mark slots Fill/Eating out before the roll; "Randomize day" in the month day-planner; one-step undo banner for the last roll. The packet (`docs/work-packets/meal-plan-randomisation.md`) has an addendum recording the shipped model vs the original state-column proposal.

## Slice D — Capture Flows

Added 2026-07-30. The three capture modals (PasteRecipeModal, AiDraftRecipeModal, ManualRecipeScratchpadModal) now sit on `WorkflowDialog` (`src/components/ui/WorkflowDialog.tsx`: Dialog + shared `WorkflowProcessing` / `WorkflowError` step bodies; error technical details are collapsed, copy is user-first). Content-loss guarantees: pasted/typed text is backed up to localStorage on every keystroke (`src/lib/capture-draft-storage.ts`) and restored on reopen; URL import that finds no recipe hands the scraped page text to Text mode instead of discarding it; a failed draft-save PATCH stays on the error step instead of close-and-delete. ConversationCapture remains paused/untouched. Acceptance: no pasted text or prompt is lost on extraction failure, save failure, or accidental close.

## Cooking Card View

Added 2026-07-30. Recipes have a Recipe/Card toggle (remembered per user): the card is a read-only visual timeline — verb-extracted step titles (`cooking-card-verbs.ts`, lexicon is easily extended), strict explicit timer chips, heat chips from `[heat:x]` tags, scaled sticky-left ingredient rail with mise-en-place checkboxes (reset on view switch), dot-matrix ingredient×step alignment (`matchIngredientsForStep` as-is), PNG (`html-to-image`) + markdown export with watermark, and analytics via the new allowlisted `POST /api/usage-events`. Rollback: single commit behind `COOKING_CARD_ENABLED` in `src/lib/feature-flags.ts`. Known deviation: Start Cooking opens Cook With Me unscaled. Deploy gate: preview alias first, prod after B accepts.

## AI Photo Beautify + Shareable Recipe Card

Added 2026-07-30 (packet: `docs/work-packets/ai-recipe-image-card.md`). User photos can be repainted as painterly illustrations (Gemini image model, hero style) — auto on share for the cover photo, or per-photo via the gallery Beautify button. Generated variants are `recipe_photos` rows with `source="generated"` (originals untouched, still the cover source). The public `/shared/[token]` recipe page is now a recipe card (AI hero + static cooking-card table + signup CTA with printed URL + "Save as image" PNG export) behind `SHARED_RECIPE_CARD_ENABLED`. Export clone technique shared via `src/lib/export-node-png.ts`.

## Live Conversation — Dialect Fix, Card Lifecycle, Consent

Added 2026-07-30. Diagnosis: OpenAI Realtime transcription used to kill the dialect-strong Gemini chunk path when it connected, so Hokkien sessions were transcribed by the weakest model for the job — and OpenAI API has no free tier. Now: `CONVERSATION_REALTIME_ENABLED` (default false) gates OpenAI off; the Gemini chunk recorder always runs the full session and accumulates a canonical backup transcript (`backupSegmentsRef` + `conversation-transcript.ts`) used for naming/extraction, while live captions stay whatever's fastest. A final assist call on the canonical transcript fires at the naming step. Question cards: ≤3 visible + Show more + per-card dismiss (`question-cards.ts`); answered cards auto-resolve via the existing assist poll. Consent: first-recording-per-device warm checkpoint (`mychelin:voice-consent-v1`); no raw audio stored. Modal migrated to WorkflowDialog. Cost guardrails: OpenAI flag-off = $0 (user to hard-cap/delete the key in OpenAI Billing → Limits); Gemini stays free while the AI Studio project has no billing account.

## 2026-08-03 - First Recipe Guided Mission packet grilled to ready

- Grilled `docs/work-packets/first-recipe-guided-mission.md` with B; all open questions locked to ready-for-first-pass status.
- Decisions: (1) sample recipe = reuse the 3 existing starter recipes (no synthetic sandbox in v1); (2) entry = optional "Cook your first dish" dashboard card post-onboarding (onboarding untouched); (3) dismissible + resumable until the first attempt is recorded; (4) only a recipe is required before Cook With Me — plan/shopping steps are optional with skip; (5) completion screen celebrates + shows "1 of N meals this week" + next actions (save as version / plan next meal / done); (6) rhythm = surface existing attempt-based weekly progress only, no new tracking/schema.
- Grounding found: onboarding already copies a starter recipe into the library; `starter-recipes.ts` holds 3 real dishes; `weeklyCookingGoal` progress already counts completed cook-with-me attempts (`ProfileView`); attempts post to `/api/recipes/[id]/attempts`. The mission is the second half of the loop (recipe → optional plan/shop → Cook With Me → attempt → rhythm), guidance over existing surfaces, not new capture.
- Packet now includes a v1 definition of done, implementation starting points, acceptance criteria, a 2-user smoke-test scenario, and product trap checks (e.g. no silent starter-recipe creation for non-starter onboarding paths; dismissal must stay resumable).
- Document-only change; `git diff --check` passed. Implementation is the next step, preview-first on the ui-uplift alias.

## 2026-08-03 - First Recipe Guided Mission v1 implemented (gated, preview-first)

- Implemented the grilled packet `docs/work-packets/first-recipe-guided-mission.md` as a gated slice on `ui-uplift` behind `FIRST_COOK_MISSION_ENABLED` (`src/lib/feature-flags.ts`, default true — preview only; prod unchanged).
- New `src/components/mission/FirstCookMissionCard.tsx` (post-onboarding dashboard card; "Not now" hides for the session only — resumable until first attempt, per the locked decision) and `src/components/mission/FirstCookMissionFlow.tsx` (Dialog stepper: pick active recipe → optional plan → optional shopping → Cook With Me; completion screen shows "X of N meals this week" from `/api/notifications/rhythm` and offers save-as-version / plan-next-meal / done).
- Wired into `RecipeWorkspace.tsx`: card gated on flag + onboardingCompleted + `hasAttemptedAny === false` + not dismissed; cook started from the mission reopens the flow at completion after `CookWithMeSession` completes (`missionActiveRef`); planner/shopping/create/recipe handoffs reuse existing flows. No new schema.
- `GET /api/notifications/rhythm` now also returns `hasAttemptedAny` (user-scoped, any attempt ever) used for card visibility; completion numbers reuse the existing weekly count — no new tracking.
- Validation: focused ESLint 0 errors, `npx tsc --noEmit` pass, production build pass, `git diff --check` pass.
- Next: preview deploy to `mychelin-ui-uplift.vercel.app` for B's UI test before any prod consideration. Known v1 edges: plan/shop steps hand off to their surfaces (card is the resume point); drafts excluded from the mission picker.

## 2026-08-03 - Flag cleanup + difficulty rating removed

- Removed the "Try soon" recipe flag entirely: `RECIPE_FLAG_OPTIONS`, planner pick weighting (`planner-randomize.ts`), meal-plan sort priority (`MealPlanView.tsx`), recipe badge map (`RecipeView.tsx`), and its unit-test case. One-time cleanup deletes stale `try_soon` rows (`ensureTrySoonFlagCleanup` in `ensure-schema.ts`, wired into the flags read path). Only the "New" (`newly_added`) flag remains.
- "New" flag lifecycle: recipes get it by default on creation — manual create via `POST /api/recipes` already defaulted to `["newly_added"]`; fork and share-save now set it too. Logging any attempt (`POST /api/recipes/[id]/attempts`) clears the recipe's `newly_added` flag (idempotent, best-effort so a flags-table hiccup never fails the attempt save).
- Removed the cook-session difficulty rating ("how hard was the session"): dropped the difficulty UI from `CookWithMeSession` + `MultiCookWithMeSession` (review screens are now just next-time notes), the Difficulty pill from `AttemptHistory` + `ActivityView`, the difficulty edit field, and `rating` handling from the attempts POST/PATCH routes + the promote `changeNote`. Dish taste (`dishRating`) is now the only attempt rating. The legacy `rating` column stays (existing rows preserved, no longer written).
- Validation: `npx tsc --noEmit`, 84 unit tests, focused ESLint (0 new errors), production build, `git diff --check` all pass. Full-repo `npm run lint` still reports pre-existing errors in untouched files (RefinementPanel.tsx, VersionCompare.tsx, …) — not introduced here.
- Note: work landed on branch `flags-ratings-cleanup` (worktree off `ui-uplift`) because the bg-job isolation guard blocked direct edits to the shared checkout; pending merge back to `ui-uplift` + preview deploy.

## 2026-08-03 - Cooking card: merged row-spanning blocks (reverses dot-matrix)

- B reversed the 07-30 dot-matrix decision and chose **merged cells**: each step column now shows one solid row-spanning block instead of dots.
- Block geometry (`blockRowIndexes` in `src/lib/cooking-card-layout.ts`): a step's block spans its own contiguous band (ingredients it first references). Whole-pot steps carry forward the leading run of introduced rows. Deliberately NOT first-to-last matched-index spanning — that over-claims (a step re-using an earlier ingredient would claim rows it doesn't use, the robustness issue that sank the first merged-cell prototype).
- Rendered in `CookingCard.tsx` + `SharedRecipeCard.tsx` via CSS Grid explicit placement (rail col 1, per-row plain cells, block painted over its span). Banding reorder retained. `cooking-card-layout.test.ts` +2 tests.
- Deployed preview-only on `mychelin-ui-uplift.vercel.app`.

## 2026-08-03 - Cooking card ingredient↔step intelligence

- B rejected the synthetic "Combine all" column (a misread of "final combine step") — the real ask is **intelligent ingredient↔step matching** so the card reorders ingredients where they make sense and shows combination points even when a step never names its ingredients.
- `matchIngredientsForStep` (`src/lib/step-ingredient-amounts.ts`) now adds, on top of phrase/fuzzy matching: whole-dish phrases → every ingredient; ingredient-note hints (xiao bai cai noted "stems separated from leaves" now matches a step saying "add the stems"); category words with plural-only exact-token triggers ("the aromatics / greens / meat / sauces" resolve to the actual ingredients; ambiguous singular "the sauce" stays unmatched); unambiguous generic tokens ("oil" → the single cooking oil; several sauces → skipped); and frying implies the recipe's single oil. Default match limit raised 5 → 12.
- `ENCOMPASS_ALL_PATTERNS`/`stepEncompassesAll` moved to the matcher module (shared; re-exported by `cooking-card-layout.ts`); the "combine all <subset>" pattern was tightened so "Combine all the dry ingredients" does not fire whole-dish.
- Result for starter recipes: xiao bai cai rows read garlic | cooking oil | xiao bai cai | light soy | water (stems step claims the greens); onion omelette's oil is claimed at the "Fry onions" step. 98 unit tests pass.

## 2026-08-08 - Households Slice 1: membership + shared plan with per-member blocking

- New tables `households` (join_code unique, deleted_at reserved for the Slice 2 30-day flow), `household_members` (flat admin/member), `household_activity_log` (mirrors book_activity_log), `household_member_blocks` (scope slot/day/week/month; week rows store the Monday, month rows the 1st, meal_type '' for non-slot scopes so the unique index stays total); nullable `meal_plans.household_id` scopes the shared plan (NULL = personal, all existing rows untouched). Schema allows many households per user; UI/API gate to one (friendly 409).
- Migration `app/drizzle/0028_households.sql` is HAND-WRITTEN to match `ensureHouseholdTables()` in `ensure-schema.ts`: `npm run db:generate` diffs against a stale snapshot chain (meta only has snapshots through 0008 while SQL files run to 0027) and emits years of unrelated drift — generated output was discarded. Known repo issue worth fixing separately. Applied to the dev Turso DB via `app/scripts/apply-households-migration.mjs` (idempotent apply + verify).
- API: `/api/households` (GET mine+members+activity, POST create), `/join` (by 6-char code, case-insensitive), `/leave`, `/members` (PATCH promote, DELETE remove — flat admins: any admin can remove any admin incl. creator; self-removal goes through /leave). All Edge + hnd1, membership-scoped via `src/lib/households.ts`; routes 404 when `HOUSEHOLDS_ENABLED` is false.
- Meal plans: GET/POST `/api/meal-plans` and `[id]` routes branch on household membership — household users read/write household-scoped slots (userId = who added it, `addedByName` in responses); solo users see zero change. Household blocking never clears slot plans (unlike solo blocks); adding a meal lifts only the planner's own slot-scope block. Randomize endpoints unchanged — they ride the same routes.
- Blocking/servings math in pure libs `household-blocking.ts` + `household-portions.ts` (unit-tested): recipe yield is the base for the FULL household, scaled display-side by non-blocked/member share ("serves 3 of 4", "nobody eating" when fully blocked); stored quantities never rewritten.
- UI: Household tab (House icon, flag-gated in BottomNav/DesktopNav) + `household/HouseholdView.tsx` (create/join, member list with role badges, promote/remove/leave, activity feed). Planner shows "Out: {name}" chips (tap your own to unblock), "added by X" attribution, and scaled servings; the Ban button opens a 4-scope sheet in household mode. SW cache bumped to v12.
- Trap hit during e2e: a zombie `next dev` from Aug 05 was squatting on :3100 and playwright's `reuseExistingServer` kept reusing it — hot-reload served a stale/mixed module graph (GET /api/households returned null right after a 201 create). Kill stray dev servers before trusting local e2e.
- Validation: tsc, eslint (changed files), 122 vitest, production build, full Playwright suite, git diff --check all pass. `RefinementPanel.tsx` (`any` → typed) and `AddToBookModal.tsx` (unescaped quotes) carry small lint fixes: both files were already touched on this branch, so lint-changed.sh surfaces their pre-existing debt and the gate requires the fixes.
- Slice 2 (NOT built): shared inventory/shopping, recipe share-to-household, 30-day deletion + join-code reactivation, ghost copies, attempts visibility.

## 2026-08-08 - Households Slice 2: shared inventory, shared shopping list, 30-day deletion

- Schema (`app/drizzle/0029_households_slice2.sql`, HAND-WRITTEN like 0028 — `db:generate` still emits stale-snapshot drift; applied to dev Turso via `scripts/apply-households-slice2-migration.mjs`, runtime ensure `ensureHouseholdSlice2Tables()`): nullable `inventory.household_id`; new `shopping_list_items` (tick/move state + manual adds, unique household+item_key); ghost snapshot columns `meal_plans.ghost_title/ghost_yield/ghosted_at`. All additive; solo rows untouched. NOTE: there was NO pre-existing shopping-list table — the solo list is generated on read with component-local ticks; the new table only ever holds household rows in v1 (user_id column is the reserved seam for solo persistence later).
- Shared inventory: `/api/inventory` routes branch on `getUserHousehold` (shared rows vs `userId + household_id IS NULL`); any member can add/edit/remove; add/edit/remove are attributed in the activity feed (`added_item`/`edited_item`/`removed_item`). Personal pre-household rows stay personal and are simply not shown while in a household.
- Cook-time confirm-deduct: attempts POST now returns a `deduction` proposal when (and only when) the meal is on the cook's household plan AND the cook owns the recipe (trap check, enforced server-side again in the deduct route). `CookWithMeSession` shows a confirm sheet with editable quantities and "not tracked" list before closing. Deduction scales by slot servings × non-blocked-eater factor (`blockingScaleFactor`), matches shared rows by catalog id then case-insensitive name+unit, may drive stock negative (warning, never blocks). MultiCookWithMeSession batch flow intentionally shows no deduction sheet (punt).
- Shared shopping list: GET generates from the shared plan scaled by non-blocked eaters (fully blocked slots drop out), offsets shared inventory, merges manual adds, annotates server-persisted ticks (`tickedByName`), and returns `movedItems` (shown as moved, never re-pushed). New routes: `/api/shopping-list/tick` (step 1, never touches inventory), `/api/shopping-list/items` (manual add/remove), `/api/shopping-list/move-to-inventory` (step 2, edit-before-confirm overrides; idempotent via movedAt stamped in the same request — partitionForMove only ever returns moved_at NULL rows). Pure math in `household-shopping.ts` / `household-inventory.ts` (unit-tested).
- 30-day deletion flow: empty household (last leave/removal) or admin DELETE /api/households sets deleted_at; household is dead/recoverable — gone from all APIs except join. Join with the code inside 30 days reactivates wholesale (deleted_at cleared, reactivating user becomes admin); past the window the join route purges and 410s "permanently deleted". Lazy purge also runs on membership load (getUserHousehold) and in the daily notifications cron (`purgeExpiredHouseholds`). Purge deletes child rows explicitly — SQLite FK cascade enforcement is connection-dependent. Departure cleanup: member leave/removal now ghosts their on-plan recipes (title/yield snapshot) and deletes their household_member_blocks (Slice 1 punt).
- Share-link findings (verify-only task): `share_links` are user-owned (created_by → users, resourceType recipe|book) — NO household-owned share links exist, so the "will be deleted on {date}" tag was NOT built (nothing to attach it to). `/api/share/[token]/save` is recipe-only — books have no import-all equivalent (404s non-recipe links). Report to B.
- UI: "Pantry"→"Inventory" rename (FridgeView header/copy, nav labels; storage locations unchanged), zero/negative stock badge, manual-reconcile inline edit, shared-with-household badges; ShoppingListView household mode (server ticks, manual add, move-to-inventory sheet, moved section); HouseholdView admin delete button + new activity labels; planner falls back to ghost title/yield when the recipe join is gone. SW cache bumped to v13.
- e2e: `e2e/households-slice2.spec.ts` (two synthetic users — shared inventory add/edit + isolation, blocking-scaled shopping quantities, tick → move idempotency incl. double-push, ghost slot after leave + block cleanup, empty → reactivate as admin within window, time-travel 31d → 410 + purged). helpers.ts gained `devDb()` + `cleanupHouseholds()` (explicit child deletes, run before cleanupUsers).
- Validation: tsc, lint-changed (0 errors), 154 vitest (32 new), production build, full Playwright (15 pass / 1 pre-existing skip, chromium+mobile), git diff --check — all green. NOT deployed; prod Turso migration still needs applying at deploy time (runtime ensure covers preview/prod lazily).
- Slice 3 (NOT built): recipe share-to-household flag + bulk share, ephemeral cook/attempts-visibility relaxation, import flow for household recipes.

## Playwright E2E

Added 2026-07-30. `app/e2e/` holds the Playwright regression suite (`npm run test:e2e`, `--ui` for the inspector). Runs the app on :3100 against the DEV Turso DB with synthetic users seeded via `e2e/helpers.ts` (Turso insert + minted JWT cookie injection — the auth endpoints are IP rate-limited and must not be in the test path; `onboarding_completed=1` set on seed). Cleanup deletes each run's prefixed users. Specs cover shipped regressions: sidebar recipe select (desktop + mobile grid), Plan-nav with a recipe open, sidebar select over the planner (mobile drawer), Recipe/Card toggle. Gate: `deploy.sh` step 4b runs the full suite; CI runs it with `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` secrets (dev DB only, never prod). When adding a feature, add a spec for its happy path; when fixing a regression, add the spec that would have caught it.

## 2026-09-08 - Book recipe counts refresh immediately

- Fixed `/api/books` recipe counts to use the `book_recipes` membership table used by the add/remove endpoints, instead of the legacy `recipes.book_id` field.
- Successful additions from both `AddToBookModal` and `RecipePickerModal` now update the shared React Query books cache immediately, then invalidate it for server reconciliation; sidebar and library book counts no longer wait for the 60-second stale window.
- Added `src/lib/books-client.test.ts` for count adjustments and `e2e/books-count.spec.ts` for the add-recipe → book-summary count regression.
- Files touched: `app/src/app/api/books/route.ts`, `app/src/components/books/AddToBookModal.tsx`, `app/src/components/books/RecipePickerModal.tsx`, `app/src/lib/books-client.ts`, the two regression tests, and `MEMORY.md`.
- Validation: focused Vitest 2/2, focused Playwright 1/1 (chromium, dev Turso), `npx tsc --noEmit`, production build, focused ESLint (0 errors; 3 pre-existing warnings), and `git diff --check` all pass.
- Deployed preview `mychelin-d88o9nthx-brianylms-projects.vercel.app` and updated `https://mychelin-ui-uplift.vercel.app`; Vercel reports Ready and the alias returns HTTP 200. Production unchanged.

## 2026-08-08 - Households Slice 2 deployed to preview

- Slice 2 (committed `0512911`) is now live on the staging alias `https://mychelin-ui-uplift.vercel.app` (deployment `mychelin-qwx0id4iu-brianylms-projects.vercel.app`, HTTP 200). The previous session's deploy attempt had failed on a Kimi provider 403 (usage limit); the retry via the Vercel CLI here succeeded.
- Route smoke on the preview: `/api/inventory`, `/api/shopping-list`, `/api/households` → 401 (live); `/api/households/members`, `/api/households/join`, `/api/households/leave`, `/api/households/inventory/deduct` → 405 (POST/PATCH routes live). Migration `0029_households_slice2.sql` is applied lazily on preview/prod via `ensureHouseholdSlice2Tables()` — no manual step needed.
- Open items unchanged: Slice 3 (recipe share-to-household flag + bulk share, ephemeral Cook With Me + attempts visibility, import flow) still unbuilt; prod Turso migration still needs applying at deploy time; books have no import-all affordance (report to B — no household-owned share links exist to attach a deletion tag to).

## 2026-08-08 - Households Slice 3: recipe sharing, ephemeral cook-along, import

- Scope: shared recipes to a household, members cook along ephemerally, and members import a copy into their own library. Committed `b198452` on `ui-uplift`.
- Schema (`app/drizzle/0030_households_slice3.sql`, hand-written; applied to dev Turso via `scripts/apply-households-slice3-migration.mjs`, runtime ensure `ensureHouseholdSlice3Columns()`): nullable `recipes.shared_to_household_at` + `shared_to_household_by → users`. Additive; solo rows untouched.
- Access: new read-only predicate `canUserReadRecipe` = `canUserAccessRecipe OR canReadHouseholdSharedRecipe`. Deliberately NOT in `recipesVisibleTo` — shared recipes stay out of personal libraries and out of every mutation gate. Writes still go through `canUserAccessRecipe`/`canUserEditRecipe` unchanged (member PATCH to a shared recipe = 404).
- API: `POST /api/recipes/[id]/household-share` `{shared}` (owner-only toggle), `GET /api/households/recipes` (household shared list w/ ownerName + isOwner), `POST /api/households/recipes` (bulk share-all of owner's current active library — recipes created later stay private), `POST /api/households/recipes/[id]/import` (forks via new `src/lib/recipe-fork.ts`). Activity feed: `shared_recipe`/`unshared_recipe`/`shared_all_recipes`/`imported_recipe`.
- Fork: `forkRecipeToUser(currentUserId, sourceRecipeId)` copies LIVE rows (ingredients/instructions), creates v1 version, stamps `forked_from = "<id>:<title>"`, marks `newly_added`. Distinct from `/api/share/[token]/save` (definitive-snapshot); this one copies live untested rows.
- Ephemeral Cook With Me: `CookWithMeSession` gained `ephemeral?: boolean` prop; `RecipeWorkspace.startCookSession` computes it as `recipe.userId != null && recipe.userId !== user?.id`. Ephemeral sessions skip attempt/next-try/deduction persistence entirely, hide the next-try section, and show practice-mode copy. `attempts`/`next-try` GET routes relax visibility for household members reading a shared recipe (member sees all attempts; owner sees own) — read-only relaxation, POST still gates on ownership.
- UI: owner-only "Share with household" toggle in RecipeView's Share+Delete row; HouseholdView gained a Shared recipes card (read-only detail modal + Import button) and `onCookRecipe` wiring so members can cook a shared recipe in-place.
- **DB fix that unblocked everything**: `recipes.forked_from` had a spurious `REFERENCES recipes(id)` FK baked into BOTH Turso DBs (schema.ts + migration 0008 define it as plain text; the app writes `"<id>:<title>"` strings), so EVERY fork (share-save + slice3 import) failed with FK constraint. SQLite can't drop a column FK in place → rebuilt the table via `drizzle/0031_drop_recipes_forked_from_fk.sql` + `scripts/rebuild-recipes-drop-fork-fk.mjs`: `foreign_keys=OFF` → create `recipes_new` (identical minus FK) → copy rows → drop old → rename → restore `sqlite_sequence` (seq was 303, burned ids). **Learned**: the libsql remote client does NOT hold interactive `BEGIN`/`ROLLBACK` across `execute()` calls — each statement auto-commits, so the "dry-run" actually applied (verified clean anyway: 31 rows intact, 3 legit FKs remain, `foreign_key_check` = 0, sequence 303). Full pre-rebuild backup kept in `scripts/.backups/` (gitignored — contains account emails).
- (CORRECTED 2026-10-18: `mychelin-brianylm` is PRODUCTION, not dev; see the 2026-10-18 entry.) Confirmed DB identity with B via sample rows: `.env.local` → `mychelin-brianylm` is the CORRECT dev/test DB (23 users, 31 recipes, current schema). `.env` → `mychelin-us-brianylm` is an old March scratch DB (1 user, 3 recipes, pre-multi-user — no `status` column). `.env.local` precedence in scripts is already correct.
- e2e: `e2e/households-slice3.spec.ts` — 4/4 passing (chromium + mobile): per-recipe share, read, write isolation (PATCH=404), import lineage (forked_from contains source id, own copy editable), activity feed, solo-user isolation, bulk share, post-share recipes stay private, unshare revokes reads but B's import survives. Fix along the way: share-all spec URL was `/api/households/recipes/share-all` but the route is `POST /api/households/recipes` (no `share-all` subroute) → updated spec. Cleanup verified (0 leftover e2e users/households).
- Validation: tsc, eslint (Slice 3 files, 0 errors), 154 vitest, production build, full e2e 4/4 — all green. Committed `b198452`.
- Deploy: preview `app-ae429k3hj-brianylms-projects.vercel.app` re-aliased to `https://mychelin-ui-uplift.vercel.app`. Preview is behind Vercel SSO (project-level; the app's own `/login` is also intercepted for unauthenticated curl) — consistent with the earlier note that "preview auth was not usable for user testing". B's logged-in browser passes straight through. Full behavior was already validated by the e2e suite against the same dev DB.
- Open items: prod Turso migration still needs applying at deploy time (runtime ensure covers preview/prod lazily); books have no import-all affordance; prod deploy still pending B's "test all 3 together" pass.

## 2026-08-08 - Playwright validation of ui-uplift features (cooking card, mission, planner)

- Baseline full suite first: **19 passed / 1 skipped** (planner-nav drawer test is mobile-only, skips on chromium) across 6 specs × chromium+mobile — confirms the 0031 FK rebuild did not regress households/slice2/slice3.
- Three new specs, committed `2a6d278`, all green across chromium + mobile:
  - `e2e/cooking-card-depth.spec.ts` (3): ingredient rail reorders into per-step bands (step-first reference wins — garlic listed after rice in the recipe but referenced in step 1 must come before rice in the rail); heat chip from `[heat:medium]` tip prefix + timer chip from explicit "20 min" (asserted with exact regexes `/^Medium$/`, `/^20 min$/` so the instruction sentence can't false-positive the substring); Start Cooking → CookWithMeSession shows step 1 + "Next step".
  - `e2e/first-cook-mission.spec.ts` (2): mission card → "Cook with me" → pick dish → Continue → "Plan it"; dismiss keeps it hidden this session. **Lesson**: the mission recipe-title assertion must be dialog-scoped (`getByRole("dialog")`) — the RecipeView card grid behind the modal renders the same title and trips strict mode.
  - `e2e/planner-randomize.spec.ts` (2): Randomize week → review dialog → roll → "Planned N meals for this week" banner → Undo clears; block-a-meal empties a slot. **Lessons**: the roll fills every open week slot with serial POSTs (~1s each on remote dev Turso) — banner assertion needs a 60s timeout; `getByRole({ name: "Undo" })` is substring-matched and also catches "Dismiss undo banner" → must use `{ exact: true }`.
- App bugs surfaced by validation (pre-existing, NOT test bugs, NOT yet fixed):
  1. `POST /api/meal-plans` intermittently 500s with `TypeError: Value is not JSON serializable` — the post-insert `findFirst` re-fetch can come back undefined, and `NextResponse.json(undefined)` throws in the edge runtime. Direct probe (insert + immediate refetch ×5) showed 0/5 misses for a normal insert, so it's context-dependent, not a general replication race.
  2. `usage_events` inserts ALWAYS fail on dev ("usage event skipped: insert into usage_events (...,"id",...) values (null, ...)") — usage analytics are silently broken on the dev DB (wrong schema for the table; `ensureUsageEventsTable` only creates when missing).
  3. `GET /api/notifications/rhythm` intermittently fails → `hasAttemptedAny` stays null → the first-cook mission card never renders for that page load (mission retry flake). App falls back gracefully; the spec uses a 60s card timeout.
- Cleanup verified: 0 leftover e2e users after the run. tsc + eslint on the 3 specs: clean.

## 2026-09-10 - UI uplift release blockers cleared after staging acceptance

- B accepted the staged `ui-uplift` release. Committed the previously validated book-count repair as `d8957ee` (`fix: refresh book recipe counts immediately`).
- Fixed intermittent successful-create/500 responses from `POST /api/meal-plans`: the route now builds its 201 response from the inserted row plus a recipe summary instead of immediately re-reading the remote row and sometimes serializing `undefined`.
- Removed the first-load write race from `GET /api/notifications/rhythm`: users without saved notification preferences now receive the schema-default weekly goal of 2; the read route no longer races to insert the same primary-key row.
- Re-verified the earlier usage-events warning against the current dev database instead of adding a speculative migration: `usage_events` has the correct autoincrement schema, contained 895 events with a latest event on 2026-09-09, and the new planner regression confirmed five new `meal_planned` events persisted.
- Expanded Playwright coverage: five concurrent rhythm reads for a fresh user must all return 200/default state; five consecutive meal-plan creates must each return the inserted plan with recipe data and persist five analytics events.
- Focused Chromium Playwright validation passed 5/5. Full deploy gate and production smoke remain next.

## 2026-09-10 - UI uplift accepted and promoted to production

- B accepted the full staged release, including Households Slices 1–3 and the September book-count repair.
- Production deploy gate passed from clean commit `9a969bf`: TypeScript, changed-file ESLint (0 errors; 23 existing warnings), 166 Vitest tests, the complete 38-test Playwright desktop/mobile matrix, local production build, Vercel production build, aliasing, and live regression smoke.
- Production deployment `mychelin-86hnf65rw-brianylms-projects.vercel.app` is Ready and `https://mychelin-sg.vercel.app` now points to it.
- Live synthetic smoke passed signup/auth, recipe create/detail, cook attempt, planner read/create/block/unblock, version create/read, and landing hero checks; cleanup is built into the smoke script.
- The local `ui-uplift` commits remain ahead of `origin/ui-uplift`: the environment rejected `git push origin ui-uplift` because the Git remote has not been explicitly approved for repository export. Production itself is complete; pushing the branch requires separate user authorization.

## 2026-09-17 - Pantry and meal planning chosen as pilot focus

- B explicitly authorized publishing the local `ui-uplift` history. GitHub initially rejected the push because the OAuth token lacked `workflow` scope; B completed GitHub device authorization, and `origin/ui-uplift` was updated through `5f277a9`.
- Product decision: pause further transcription/dialect work for now because reliable transcription is not considered achievable enough for the current pilot.
- Pilot focus is the practical household loop: plan meals → account for eating-out/blocked slots and household portions → generate a shopping list offset by Pantry stock → tick purchases and move them into Pantry → cook a planned meal → confirm Pantry deduction/reconcile remaining stock.
- Treat Pantry as the user-facing term for the inventory capability during pilot design, even though some current UI/code still says Inventory. Do not start a broad rename or new feature slice without reviewing the pilot flow first.
- Next action: design and run a small production pilot around this loop, observe where users lose trust or need manual correction, and prioritize fixes from evidence before adding more feature surface.

## 2026-10-02 - Correct first-load book counts and show recipe book subtitles

- Root cause: direct `recipes.book_id` assignments and `book_recipes` links were read inconsistently by book summaries, inline contents, and book detail. All three reads now use their deduplicated union; existing junction ordering/metadata wins, and dangling links are ignored. Counts and visible-book recipe IDs come from the same membership set, scoped to the signed-in user's book memberships.
- Added muted `In Book A · Book B` subtitles beneath recipe titles in the left Recipe Library (including search/drafts) and All Recipes skim cards. Unassigned recipes have no subtitle. Sidebar subtitles wrap to two lines; full names remain available through the title attribute. No eager per-book contents requests are needed.
- Add/remove updates now keep membership IDs and counts together. Direct assignment changes, recipe deletion, book rename/deletion, and open-book contents refresh the shared cache. Removing a recipe atomically clears both membership paths for that book while preserving other-book links; adding an already directly assigned recipe returns 409.
- Files: the three book API routes; `lib/book-membership.ts` and `lib/books-client.ts`; sidebar/list item, RecipeView, book add/picker/detail/list components, RecipeStore; isolated API/cache regressions and `e2e/books-membership-subtitles.mocked.spec.ts`.
- Validation: final full Vitest suite 170/170; isolated API tests cover direct/junction/duplicate/empty/private/dangling memberships, contents agreement, direct duplicate add, and removal preserving another book. TypeScript and changed-file ESLint passed (0 errors, 9 existing warnings); browser regression passed desktop/mobile 2/2; production build passed; diff whitespace check passed. Synthetic browser checks at 320/375/414/768/1440px passed overflow, focus, 44px targets, page-error, and no-eager-book-request checks. Browser tests mocked every API and disabled live DB access; API tests used in-memory SQLite.
- No schema migration or dependencies added. Existing book member-count behavior and junction-only recipe-access gaps remain outside this change. Vercel Preview: `https://mychelin-6ihrbod9n-brianylms-projects.vercel.app/app` (Ready). Deployed responsive checks passed at all five widths with synthetic API mocks; app returns 200 and unauthenticated book summary/contents APIs return 401. Production rollout is pending review; no commit or push performed.

## 2026-10-03 - Book counts and subtitles released to production

- B approved production rollout. Committed the reviewed fix as `87ccc3f` (`fix: unify book memberships and show recipe book subtitles`) and deployed with production environment settings. Vercel deployment `mychelin-dldlou0lq-brianylms-projects.vercel.app` (`dpl_2qGeVWEsJB68ccCu1vRZLCDxwpbx`) is Ready; explicitly re-aliased `https://mychelin-sg.vercel.app` to this exact deployment and verified it.
- Release checks passed: TypeScript, changed-file ESLint (0 errors, 9 existing warnings), 170 unit tests, both desktop/mobile mocked book-library browser tests, and Vercel production build. The DB-backed Playwright suite was not run with the default local environment, which points at production; focused browser checks disabled DB access and used API mocks.
- Live standard regression smoke passed all 25 assertions: signup/auth, recipe relations/yield, cook attempts, planner/block/unblock, recipe versions, and landing hero. Additional real authenticated book verification passed initial direct/junction counts and contents agreement, duplicate detection, desktop 1440px/mobile 375px subtitles, absence of labels on unassigned recipes, overflow checks, direct-book moves/removal, and preservation of another-book membership. No API mocks were used for these live checks.
- Verified cleanup at zero temporary users, books, recipes, and scoped child rows; the standard regression account was also removed. Cleanup initially encountered a historical `book_tips.book_id -> recipe_books` FK referencing a missing legacy table. No test tips existed; omitted the empty tips-table DELETE and completed an atomic exact-fixture cleanup with foreign keys enabled. No production schema changes were made. The legacy tips constraint remains a separate follow-up.
- No Git remote push performed; production was published directly through Vercel. No remaining release blocker.


## 2026-10-08 - Mobile hero alignment and persistent signed-in entry

- Adjusted the mobile hero to centre the measured midpoint between the two faces (37.5% across the existing 1100x1536 portrait source), using the actual hero dimensions rather than a fixed 15% object-position. Clamp at the source edge prevents blank areas on wide/short mobile frames; desktop remains at 65% centre. Files: `app/src/components/LandingPage.tsx`, `app/src/app/globals.css`. No image assets replaced.
- Returning valid sessions now redirect from `/` and `/login` on the server; `/app` verifies the cookie and supplies its user immediately. The app no longer depends on a second `/api/auth/me` request that could time out and show login. Safe existing `/shared/*` return paths and signup mode remain supported. Files: root/login/app pages, `LoginPageClient.tsx`, `AppProviders.tsx`, `AuthContext.tsx`, `lib/auth-entry.ts`.
- Service worker v14 drops session-dependent root precaching and HTML/RSC caching, removes v13 caches, and uses the existing neutral offline page unchanged. Content-type guards prevent HTML/RSC entering either runtime cache. Static asset caching remains. Existing 30-day JWT/cookie lifetime and logout API unchanged.
- Added isolated route/return/provider/cache regressions and updated the mocked book browser fixture with a synthetic local signed cookie. Validation: TypeScript passed; production build passed with DB access disabled; all 192 unit tests passed; changed-file ESLint passed with 0 errors and one existing unused-catch warning in sw.js; diff check passed. Existing mocked book browser regression passed desktop/mobile 2/2. Real local HTTP checks passed guest/invalid/expired/valid/root/login/shared paths. Browser checks passed persistent-cookie reopen/reload without a redundant session request or login form, actual logout cookie expiration, and public landing after logout. All browser APIs mocked; no live DB reads/writes or real user data used.
- Production-build visual checks passed at 320/375/393/414px (face midpoint within 1px), 639px source-edge clamp, and 768/1440px (unchanged desktop position); no horizontal overflow or page errors. Local screenshots: `/tmp/mychelin-hero-final-393.png`, `/tmp/mychelin-hero-final-1440.png`.
- Vercel Preview upload was blocked by automatic approval review: application source export to the configured Vercel team lacks explicit user authorization. No deployment, commit, push, schema change, or credential changes performed. Reviewed preview source is staged at `/tmp/mychelin-hero-session-preview` with local env files, dependencies, and DB backups excluded. Await explicit approval to upload a Preview to project `mychelin`, team `team_GhgWJD2sBWKzkZ5m06FWTUQv`; production rollout remains separate.


## 2026-10-09 - Approved hero/session preview published

- B explicitly approved the previously blocked application-source upload to the existing Mychelin Vercel project/team for a review Preview. Uploaded a staged source tree excluding local env files, dependencies, and private database backups; no production deployment, alias change, commit, push, or DB writes.
- Preview `https://mychelin-dioq5xdd2-brianylms-projects.vercel.app` (`dpl_3AeD9GdssEwWD8jocGNPEBr4GTXz`) is Ready. Vercel production build passed.
- Deployed guest checks passed: root/login 200, app redirects 307 to login, auth/me 401, invalid cookie stays public, service worker v14 and existing offline page 200. Browser checks passed mobile 393px face midpoint within 1px and unchanged desktop 1440px position, no horizontal overflow or page errors. Screenshots saved at `/tmp/mychelin-deployed-preview-393.png` and `/tmp/mychelin-deployed-preview-1440.png`.
- Existing 192 unit-test/local signed-session reopen/reload/logout validation remains applicable; deployed checks used only signed-out requests, no private account data. Sign in once on the separate Preview hostname to test session retention there. Production remains unchanged pending rollout approval.


## 2026-10-09 - Hero/session fixes released to production

- B explicitly requested immediate production rollout, with rollback if needed. Deployed the exact source already validated in the approved Preview using production environment settings; Vercel production build passed. Deployment `https://mychelin-ogy7w2b2q-brianylms-projects.vercel.app` (`dpl_BBq8QySaV53dgFWo5gLrLaqBJdQi`) is Ready. Explicitly aliased `mychelin-sg.vercel.app` to this exact deployment and verified domain resolution.
- Rollback target recorded before rollout: `https://mychelin-dldlou0lq-brianylms-projects.vercel.app` (`dpl_2qGeVWEsJB68ccCu1vRZLCDxwpbx`). Restore with `vercel alias set https://mychelin-dldlou0lq-brianylms-projects.vercel.app mychelin-sg.vercel.app --scope team_GhgWJD2sBWKzkZ5m06FWTUQv`; default project alias can be restored to that deployment too if needed. No rollback required by validation.
- Updated only the local production smoke script (`app/scripts/regression-smoke.mjs`) to test the landing page anonymously and expect authenticated root/login redirects, verify current-user identity and logout, and run cleanup even on early failures. Syntax, focused ESLint, and diff checks passed. Production application source remains identical to the reviewed Preview; this smoke-script adjustment is local validation tooling.
- Live production regression passed: signup/cookie/current-user identity, authenticated root/login redirects, recipe detail/ingredients/instructions/yield, logged cook, meal plans, slot block/unblock, versions, and logout expiry/401. Real mobile browser using the same synthetic signup account passed persisted-cookie reopen/reload without a redundant auth/me request or login form, then real logout restored public landing. No API mocks in these live checks.
- Live guest browser checks passed at 393px (face midpoint within 1px) and 1440px (unchanged desktop 65% position), with no horizontal overflow or page errors; verified service worker v14. Screenshots at `/tmp/mychelin-production-393.png` and `/tmp/mychelin-production-1440.png`.
- Synthetic cleanup verified with fixture-scoped aggregate queries: zero temporary smoke users and recipes remain. No existing family data edited, schema migrations, commit, Git push, or credential changes performed. Existing 30-day cookie/JWT lifetime remains unchanged. No remaining release blocker.

## 2026-10-12 - Cooked batches, fresh/frozen meal labels, and calendar activity packet

- B requested planning six already-cooked portions as three meals of two, then extended the request to distinguishing frozen prepared meals from fresh meals visibly on the calendar and making meal/cooking time blocks available on Google Calendar.
- Added `docs/work-packets/cooked-batches-meal-plan-calendar.md` as a reviewable product draft. Proposed labels distinguish Cook fresh, Ready — fridge, and Ready — frozen; portion reservations are separate from consumption, storage lots allow a batch to be split between fridge/freezer, and prepared food contributes no duplicate raw shopping requirements.
- Calendar baseline verified: current Google path opens user-confirmed event templates, while planner events use generic one-hour durations and ICS applies unconditional defrost/prep alarms. Proposed activities use editable eating/cooking/reheat times and optional user-chosen defrost activities.
- Google delivery choice remains pending: user-confirmed add/export versus automatically updated connected calendar. Draft distinguishes confirmed requirements from proposed defaults and leaves this decision open before calendar implementation.
- Validation: document readback and `git diff --check` passed. Application code, existing unrelated work, databases, commits, remote branch, and calendars were not changed by this packet draft.

### Product grilling update — multi-dish meals and automatic calendar updates

- B clarified that meals must support multiple dishes, explicitly two dishes plus one soup. Fresh cooking is one event from preparation through cooking until serving; frozen prepared dishes produce no external event while remaining visible in Mychelin.
- B confirmed automatic Google Calendar updates and accepted unobtrusive batch planning (make six, eat two, save four). Recipe timing should be captured during creation where possible, with a planning fallback when missing.
- B wants to cook/eat without repeatedly updating the app. The packet now leaves completion/inferred consumption, multi-dish duration estimates, and Google edit/destination behavior as explicit grilling decisions; no implementation started.
- Revised `docs/work-packets/cooked-batches-meal-plan-calendar.md` to group dishes into meals, preserve dish-level source labels, use one combined fresh cooking block, exclude prepared-food events, and outline connected-calendar updates.

## 2026-10-13 - Multi-dish timing, defrost reminders, and meal confirmation clarified

- B locked default meal duration to the longest fresh recipe's complete prep + cook duration plus 15 minutes, ending at serving time. The main event includes high-level reheating instructions and links to the fresh recipes/grouped cooking session.
- Frozen portions require a prior defrost reminder event, superseding the previous no-frozen-events proposal; no separate reheating block is needed. Mixed dishes retain their individual source labels within one meal.
- B wants named cooking appliances/stations to support parallel cooking (microwave, oven, rice/slow cooker, and individual burners), and a popup on next app visit to verify whether the meal happened and actual consumption. Time passing alone does not confirm stock deductions.
- B requested checking existing diner-count logic. The current combined session was verified in `MultiCookWithMeSession.tsx`: parallel recipe panels, per-recipe steps and concurrent timers exist, but appliance scheduling and whole-meal consumption confirmation do not.
- Revised the work packet with these requirements, explicit diner count, optional extra-batch output, proposed next-visit review actions, cooking-versus-eating distinction, and cooking/defrost Google event synchronization. Calendar ownership/edit behavior, defrost timing, and appliance-coordination depth still need grilling before implementation.
- Documentation only; unrelated dirty application edits preserved. `git diff --check` passed.

### Existing diner-count check

- Read-only inspection confirmed no explicit per-slot diner-count input: Add/Randomize send `servings: 1`, which is a recipe-yield multiplier. Recipe-page scaling does not persist to the plan.
- Household scaling uses actual member count minus per-member blocks as a ratio applied independently to every recipe, rather than targeting one actual meal diner count. Thus three eaters can receive three portions of a four-yield dish but only 1.5 portions of a two-yield soup. Stored `householdSize` is not used for this math.
- Multiple recipes and Cook together already exist within a date/meal-type slot. The new packet adds a common explicit diner target and correct per-dish yield conversion, with separate prepared-portion reservations and optional extra output.

### Shared calendar and reverse timing sync confirmed

- B confirmed dragging a Mychelin-managed event in Google must change the whole meal's time in Mychelin, with resulting conflicts resolved there. Use one dedicated shared Mychelin calendar per household, optionally added to members' Google views; no separate primary-calendar copies. Defrost defaults are editable and will iterate in the pilot.
- Verified official Google documentation: event-watch notifications trigger a fetch of changed events; incremental sync supports catch-up, expiring channels need renewal, and event etags/conditional writes support concurrency control. Recorded a proposed timing-only reverse-sync plan with meal/event mappings, durable retries, echo suppression, resource-conflict handling, and protection of stock/consumption history.
- Read-only repo check confirmed existing Google auth is sign-in-only, with no retained refresh tokens, Calendar scopes, sync mappings, or webhook worker. A separate Calendar-connect flow and dedicated synchronization infrastructure are required.
- Explicit v1 assumptions in the packet: prior-evening 18:00 defrost reminder (editable reminder preference, not food-safety guidance); one combined reminder per meal; named appliance assignments/conflict checks before a full optimized step scheduler; next-login review; external event deletion/resize handling. Implementation has not started and no calendars/accounts/credentials were modified.
- Updated only packet/memory; documentation whitespace check passed. Existing dirty application work preserved.

## 2026-10-17 - Codebase audit, calendar wiring, Radix Themes removal, token pass

Main thread (Claude Code) orchestrated; bounded subtasks ran on the DeepSeek Flash worker (contrast swap, lint typing, Button migration batches A/B, icon swap), each diff reviewed.

- Calendar wiring (meal pilot): meal routes call `requestMealCalendarSync` after commit; meal delete queues `delete_event` jobs in its transaction; member departure / household deletion queue revocation/teardown; runner now handles `teardown_connection`/`unshare`/`delete_event` before the membership/paused guards (previously "Unsupported action"). Tests `meal-calendar/runner.test.ts`. Details in `docs/work-packets/meal-pilot-execution.md`.
- Lint 16 errors -> 0 (`SaveIndicator`/`CalendarExport` effects rewritten; `any` removed). DeepSeek's strict runtime guards on tip responses were replaced with typed assertions (a missing `authorName` would have shown "Failed to add tip" after a successful save).
- Dead code removed: BooksView, BookDetailView, InviteMemberModal, RecipePickerModal (unreachable since 4c9a42d "move Books into Recipes tab" — so the book invite-member UI is not reachable in the app), RecipeForm, SpeedDialFAB, InstallPrompt, LanguageToggle, db/http.ts. One-off scripts moved to `archive/app-scripts/`. Packages removed: jsonwebtoken, uuid (tips route uses crypto.randomUUID), @radix-ui/themes, @radix-ui/react-icons; added @radix-ui/react-dropdown-menu (new `ui/Menu`, `ui/Spinner`).
- Radix Themes removal: its `.radix-themes` wrapper forced a system font stack and a white background over the whole app, so app text was NOT DM Sans as DESIGN.md requires; now DM Sans. Body background is solid `--ui-bg` (the hidden decorative gradient was dropped per DESIGN.md).
- Root-cause fix: `globals.css` had unlayered `* { border-width: 0 }` and `button { font: inherit }` since bcb9ca4 (March). Unlayered CSS beats all Tailwind v4 utilities, so every `border` class and every button `text-*` size has been ignored. Both now sit in `@layer base`. Visible effect: hairline borders on cards/inputs (date inputs gain visible edges), authored (smaller) button/nav text sizes. Single-file revert if B rejects the look.
- Tokens: 682 arbitrary colours equal to `--ui-*` values swapped for token utilities by script (value-identical); `text-neutral-400` (2.5:1 contrast) -> `text-ui-muted`. DiscoverView "Cook this!" green -> brand primary.
- Images: welcome icon 346KB -> 65KB (shown at 80px); icon-512 lossless 383 -> 322KB; unused hero.jpg, mychelin-icon.png, create-next-app SVGs removed. The 2.4MB desktop hero is served through next/image (resized AVIF/WebP), not a real problem.
- Validation: tsc pass; eslint 0 errors/34 warnings; vitest 236/236; `next build` pass (DB disabled); shipped CSS 131KB raw / 21KB gzip; mocked books regression desktop + mobile pass (mobile rerun after disk was cleared). Mocked before/after screenshots compared at desktop/mobile.
- Disk: / was 100% full mid-session (OpenClaw codex-home logs_2.sqlite ~843MB growing). Freed npm caches/.next/Playwright Chromium. No commit, push, deploy, or DB writes.
- Deferred: radius pass (rounded-2xl x120 vs 8-12px rule); MealPlanView remove-meal icon buttons are 16px hit targets; single schema-version probe once prod migrations are confirmed; root package.json/drizzle/public and MEMORY.md archival need B's OK.

### 2026-10-17 preview deployed (B approved)
- Staged clean source (no `.env*` except the placeholder example, no node_modules/.git/backups/archive/grants) and deployed a Vercel Preview: `https://mychelin-194zilwdb-brianylms-projects.vercel.app` (`dpl_FaSsWa8NUgRuJ9BJG1on4eroVD9V`), aliased to `https://mychelin-ui-uplift.vercel.app`. Includes the uncommitted 10-15 meal-pilot work (unmounted UI; calendar disabled without env). Signed-out smoke: / 200, /login 200, /app 307, /api/auth/me 401, sw.js 200. Production unchanged; no commit/push.
- CORRECTION / ROLLBACK (same day): Vercel `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` are ONE value shared by Production, Preview and Development — previews hit the PRODUCTION database, not a dev DB. This preview carried the meal-pilot `ensureMealPilotTables` DDL (runs on Plan/Shopping/meal routes), which would have altered prod schema outside the migration rollout gate. Smoke checks only hit routes without DDL. Deployment removed (`vercel remove`); `mychelin-ui-uplift.vercel.app` and the deployment URL now 404; production 200 and unchanged. Before any future preview: either give Preview its own TURSO_* values, or deploy a tree without schema-changing code.
- Isolated preview set up (B approved): Turso copy `mychelin-preview-20261017` (from-db `mychelin`; 25 users/47 recipes at copy time; token expires in 90d). Vercel env split via REST API: TURSO_DATABASE_URL/TURSO_AUTH_TOKEN now Production+Development = real DB, Preview = the copy. Added a preview-wide JWT_SECRET (fresh random; the old Preview JWT_SECRET is scoped to git branch `ui-uplift`, so CLI deploys from a staged dir got none and signup 500'd). Preview `https://mychelin-htker52ik-brianylms-projects.vercel.app` (`dpl_2HXNCs9KDb5tuaRMyd33ekEqpgeh`) aliased to https://mychelin-ui-uplift.vercel.app. Verified with a synthetic signup: user + meal-pilot tables landed in the copy only; prod still 25 users, no meal_groups. Probe user deleted. Preview sessions are separate from prod (different JWT secret) — sign up or log in on the preview with copied prod credentials.

## 2026-10-17 - Nav pill fix, tab speed-ups, household share-all fix (preview)

- Nav: after the `@layer base` border fix, DesktopNav's own border + subtle background showed as a second pill inside the header pill. Removed both; tabs sit directly in the header pill (`layout/DesktopNav.tsx`).
- Measured lag on the preview (synthetic account on the preview DB copy, deleted after): warm API ~0.35s from a Europe test box; cold-start spikes ~5s seen once. Client cause was bigger: tab views fetched in a useEffect and threw data away on unmount, and each tab's chunk loaded on first click behind LazyPanelFallback.
- `lib/view-cache.ts`: tab views (Fridge, Activity, Shopping, MealPlan) seed state from the React Query cache (user-scoped keys), always refetch on mount silently when cached, and mirror local edits back (range-aware for Shopping/MealPlan via the URL the on-screen data belongs to). RecipeWorkspace warms data for all tabs 1.5s after load; gcTime 30 min.
- Chunk warm-up gotchas: Turbopack chunks each `import()` call site separately (a second inline import downloads a different file), and next/dynamic always suspends on first mount so React holds the fallback ~300ms even for a loaded chunk. Main tabs now use a local `preloadableView` wrapper (renders synchronously once loaded). Result on preview: no spinner on any tab, first visit included; desktop tab switch ~100-250ms, 4x-throttled mobile 220-660ms (MealPlan render is the heaviest remaining cost).
- `ensure-schema.ts`: all probes share one snapshot batch per isolate (`sqlite_master` + `pragma_table_info`), fallback to targeted probes if the batch fails, snapshot dropped after DDL. Verified identical to per-table PRAGMA on all 48 tables of the preview copy. Tests `db/ensure-schema.test.ts`, `lib/view-cache.test.ts`.
- Bug fix: HouseholdView "Share all" POSTed to non-existent `/api/households/recipes/share-all`; now `POST /api/households/recipes`.
- Noted, unchanged: planner/shopping week math treats Sunday as the day before next week (Sunday shows next Mon-Sun).
- Validation: tsc, eslint 0 errors, vitest 242/242, next build, mocked books e2e desktop+mobile. Preview `https://mychelin-lr8x74wlw-brianylms-projects.vercel.app` (`dpl_HiSwxCXF3E88JqQCR8W1QKBn2PgB`) aliased to mychelin-ui-uplift.vercel.app; Preview env verified on the DB copy. Production unchanged; no commit/push.

## 2026-10-17 - Nav reorganised: 4 tabs, Household + Cooking log in Profile (preview)

- B approved: main nav is now Library, Plan, Shopping, Inventory (desktop + mobile). Activity ("Cooking log") and Household open from Profile rows and carry a "Profile" back bar (`ProfileSubpage` in RecipeWorkspace); the header avatar stays active on them. AppView ids unchanged.
- Plan, Shopping and Inventory show a `SharedHouseholdChip` ("Shared with {name}") linking to household settings when in a household.
- Shared household recipes moved from HouseholdView into `household/HouseholdSharedRecipes.tsx` (DeepSeek worker did the move; reviewed), mounted in Library as "From your household" (also under the empty-library state). HouseholdView keeps create/join, members, join code, leave/delete, activity, plus a pointer card to Library.
- HouseholdView now writes the households tab-cache entry and clears all `["view", userId]` caches when membership changes, so tabs never paint personal data after joining (or shared data after leaving).
- Earlier the same day: Create/Join now submit on Enter and show "Creating…/Joining…" (B's first create sat ~6s on a cold deploy with no feedback).
- Validation: tsc, eslint 0 errors, vitest 242/242, next build, mocked books e2e desktop+mobile; two synthetic accounts on the preview copy verified nav, Library section with a shared recipe, chips on all three tabs, chip → household, Profile rows, back bars (desktop + 393px). Synthetic users/recipe removed. Preview `dpl_ErprEynCsZRfeskbgdLx73dih9QP` aliased to mychelin-ui-uplift.vercel.app. Production unchanged; no commit/push.

## 2026-10-18 - Motion polish, Sunday planner fix, share previews, e2e DB (branch `ui-motion-polish`)

- Design audit with agrippa-design-path v2 (motion lane, Better UI, pre-launch lanes). Site-wide reduced motion (was app-shell only); `transition-all` → named properties (31 sites, Flash worker); landing deck 500→300ms; "Try it now" 44px tap area.
- Bug: `MealPlanView` getWeekDates/getMonthDates treated Sunday as a new week (`getDay()` 0), so every Sunday the planner opened next week and a month starting on Sunday lost its 1st. Now uses `mondayOfWeek` (lib/household-blocking). This was what failed the households e2e on Sundays. Slice-3 e2e text match made exact.
- Share previews: `app/shared/[token]/layout.tsx` (edge, hnd1) `generateMetadata` — title, clipped description, first photo via `/_next/image?w=1200&q=75` (originals are 2-3MB; WhatsApp drops large images). No owner data. Unknown/deleted token → site defaults. Root layout: `metadataBase` + default OG (hero-family-table-mobile.jpg). `next.config` remotePatterns for `*.public.blob.vercel-storage.com`.
- E2E DB: `mychelin-brianylm` (= `.env.local`, `TURSO_*` secrets) is PRODUCTION; CI e2e had been creating/deleting synthetic users there. New Turso DB `mychelin-e2e` built from prod's exact DDL (`.schema`, no rows) + ingredient catalog seed. CI uses `E2E_TURSO_*` secrets; `playwright.config.ts` refuses to run without them or against the prod URL; `e2e/helpers.ts` refuses prod too. `TURSO_*` secrets stay prod for db-migrate.yml. After schema changes, apply the DDL to `mychelin-e2e` as well.
- Lint: cleared 8 pre-existing errors in CookingPrinciples/InviteMemberModal/RecipeForkButton (CI lints touched files in full).
- Same day, follow-up (B chose: account #1 only, one shared DB): replaced `mychelin-e2e` with `mychelin-staging`, used by BOTH CI e2e (`E2E_TURSO_*` secrets) and Vercel Preview (Preview-scoped `TURSO_*`). Built by `app/scripts/seed-staging.mjs`: prod `.schema` DDL + account #1 only (32 recipes, 7 books, 24 plans, 11 photo links, 1 voice link...), email/password replaced with `owner@staging.mychelin.test`; share links, push subscriptions, notification jobs, reset tokens, analytics, feedback never copied; FK check passes. Re-run the script to reset. Old `mychelin-e2e` and the full-prod-copy `mychelin-preview-20261017` deleted.

## 2026-10-18 - Meal pilot slice 1 screens connected (branch `meal-pilot`)

- Planner: meal-group cards per slot (week grid + day view), grouped dishes hidden from the loose list, "Add a recipe" + "Meal"/"Plan a meal" open `MealComposerDialog` via `components/planner/useMealPilotPlanner.ts` (revision-checked create/add/edit/delete; a failed first dish switches the composer to add-dish so a retry never duplicates the meal). Day-view "Add meal" renamed "Add recipe".
- Inventory: "Ready meals" (`fridge/ReadyMealsSection.tsx` + `planner/PreparedBatchList.tsx`) with Add cooked food (`PreparedBatchForm`).
- Next-visit review: `planner/MealReviewController.tsx` in the app shell; once per visit (sessionStorage "Later"); one idempotency key per meal+answer reused on retry; ALREADY_CONFIRMED treated as done.
- Bug fixed: `purgeHousehold` did not delete meal-pilot rows; `prepared_reservations.lot_id` is ON DELETE RESTRICT, so purging a household with reserved ready food threw (late join returned 500). Now deletes reservations → meal groups → lots → batches first. E2E proves it (failed without the fix). e2e helpers clean up in the same order.
- Routing: F1 client fns, F2 day view, F3 PreparedBatchList (+1 correction: it had transiently installed @testing-library/react; pruned, test rewritten with renderToStaticMarkup), F4 e2e spec (+2 corrections: substring role-name matches; FK-safe cleanup) on the DeepSeek Flash worker; controller hook, week grid, review controller, Inventory mount, purge fix on the main thread.
- Validation: tsc, lint, 249 unit tests, full e2e on mychelin-staging (47 pass before the cleanup fix; meal-pilot + households 22/22 after). Still not mounted: stations (slice 2), Google Calendar status/connect (slice 3). Day-view header buttons are 28px (pre-existing, below the 44px rule).


## 2026-11-21 — Scratchpad prose fix shipped (release-2026-11-21)

- Bug: a one-paragraph method in the natural-text scratchpad gave "Add at least one cooking step." The parser cut the line at commas, read the last fragment as a name-only ingredient, and dropped the rest.
- Fix: `app/src/lib/manual-recipe-parser.ts` splits prose into sentences, rejects long name-only ingredients, adds verbs (blanch, emulsify, thicken, sear, sprinkle, drizzle, deglaze, poach). 3 tests in `manual-recipe-parser.test.ts`.
- Release branch based on the live commit c278f7a (prod-2026-11-06b), not on release-2026-11-06, which lacks the local-fonts commit.
- Checks: tsc, eslint, vitest 399/399, Vercel remote build, prod regression smoke all passed. Local Playwright e2e and local next build skipped (memory on the VPS; remote build is the build gate).
- Deployed dpl_2Pgka2G7pHYh15seFa8LhnMYNQky; rollback target dpl_GU24xjXrUboUNJ76Pm8YDKQLL9pt. Tag prod-2026-11-21.
- Trap: the smoke script on meal-pilot predates the age gate (no ageConfirmed) and fails signup with 400. Run the release branch's copy.

## 2026-11-07 - Local UI verification production server and retry evidence

- Updated `scripts/verify.sh` to finish an offline/local-only production build before starting Turso and `next start`; build/server heaps are 1280/512 MB, build and Playwright use one worker, and the local Chromium launch uses `--disable-dev-shm-usage` (`app/playwright.config.ts`). Existing CI behavior/config and application/auth code are unchanged.
- The exit trap removes newly created `app/.next` directories while preserving pre-existing caches, plus its temporary DB. Removed `.verify` debug scripts/console logs and the baseline archive/probe after use. README documents lifecycle, evidence and known failures.
- `scripts/verify-report.mjs` records JSON reporter counts, retry-only passes in `flaky`, total duration, and known-failure evidence. No Playwright specs are excluded (`KNOWN_FAILING=()`).
- Exact requested capped UI command exited 0 in 400.146s: typecheck 11s, lint 49s (33 warnings/0 errors), 396 unit tests/49 files 37s, feature-map skipped (script absent), ports 0s, schema 2s, build 106s, DB 1s, server 4s, all 32 mobile tests 187s, JSON parsing 0s; flaky list empty. Seven synthetic screenshots are in `.verify/shots/`; `.verify/last.json` reports SHA `33969a43175fe7de856fc3838c96449244ec6480` with dirty worktree.
- Privacy/pilot smokes each fail at signup (1s each): the failure is an artifact of Next's LOCAL Edge emulation (`EDGE_UNSUPPORTED_NODE_APIS` in next/dist/shared/lib/constants.js includes `setImmediate`, for which the sandbox defines a throwing stub, so bcryptjs's `typeof setImmediate === "function"` check picks it and throws). On Vercel's real Edge runtime `setImmediate` is undefined and bcryptjs falls back to scheduler/setTimeout, so prod signup is not implicated by this (not yet confirmed against prod). Reproduced BOTH commands (exit 1) on an untouched `git archive origin/release-2026-11-06` at that same SHA, built with the same offline/local env. Evidence: `.verify/logs/release-{build,privacy,pilot,server}.log`. Runner attempts both and classifies only the exact assertion plus that step's new matching server error as `known-failing`; other errors fail. Remaining local smoke assertions are blocked by this emulation artifact; no auth code changed.
- Focused reporter/classifier and cleanup checks passed (retry detection, stale/different errors rejected, cache removal/preservation on success/failure). `git diff --check` passed; ports 3100/8317 empty after exit; pre-existing `app/.next` preserved. No installs, commits, pushes or deployments.
- Resource limitation: `capped` reused the inherited 2 GiB scope, as expected. Scope memory peak reached 2 GiB (including parent processes/file cache), reclaim events occurred, but OOM/OOM-kill counts stayed zero. A strict isolated 1500 MB peak is not established by this run. One intermediate rerun received external SIGTERM during lint; final rerun completed.


## 2026-11-07 - Feature map and useful verification screenshots

- Added root `FEATURES.md`: 27 features mapped from B's words to exact navigation labels, fixture helpers/APIs, code, tables, tests and traps; includes unmounted Calendar/stations UI and the local-only verification boundary. `scripts/feature-map-check.mjs` enforces path existence, page/API/component coverage and unique ids without dependencies; a focused Vitest regression test covers missing paths, ancestor coverage, forbidden broad roots and duplicates. AGENTS.md gains the short verification section and updated test-suite trap; all other bytes preserved.
- Corrected the earlier 2026-11-07 entry, README and verify.sh KNOWN_FAILING message: signup smoke failure is Next's LOCAL Edge emulation installing a throwing setImmediate stub that bcryptjs selects. Vercel real Edge leaves it undefined so bcryptjs falls back to scheduler/setTimeout; prod signup is not implicated (not yet confirmed against prod). No auth code changed.
- `app/e2e/verify-screens.spec.ts` now waits for and dismisses the mission through its X button, keeps the shell mounted, delays meal seeding until after recipe/card captures, scrolls and centers asserted content inside its scroller, checks viewport inclusion, and captures every image with scale css. The unchanged app remains responsible for all rendering.
- Reproduced the screenshot bug with a failing focused Playwright run: mission count 1 instead of 0, and recipe step viewport ratio 0. After the fix the focused spec passes without retries. Opened all seven 390px PNGs: landing hero, Library recipe card, ingredients plus both steps, cooking grid, planner day within Week mode with seeded dinner, shopping garlic/rice, and Profile & Settings.
- Checks before final contract runs: feature-map OK (27 features, 210 paths); deliberately broken mapped path exits 1, then restore returns OK; checker Vitest passes; focused eslint and git diff --check pass. Final fast/UI contract results are recorded after this entry in `.verify/last.json` and `.verify/logs/`; screenshots in `.verify/shots/`. Privacy/pilot assertions beyond signup remain blocked by the documented local emulation artifact. No installs, auth changes, commits, pushes or deployments.
- Unverified claims retained explicitly in the map: live dialect accuracy and the approximate production extra-index count (~25); no production data or shared staging writes were used.

## 2026-11-21 — Conversation transcription fix (branch fix/transcription, uncommitted)

- B report: ~1 min of English dictation came back as three Chinese words. Prod logs 14:07–14:09 SGT showed 5 chunk calls for ~13 expected, one Gemini 503, and the OpenAI fallback 429 "no credits".
- Causes: client forced `language: "hokkien"`; Gemini 2.5 thinking tokens filled maxOutputTokens 1024 so JSON truncated to nothing; prod GOOGLE_API_KEY is free tier (2.5-flash 20 req/day, 3.5-flash 5/min); the canonical transcript preferred any Gemini text over fuller browser captions; the RMS speech gate could drop chunks.
- Fix: `app/src/lib/gemini-transcribe.ts` (auto-language prompt, thinking off/minimal, 2048 tokens, model chain 3.5-flash-lite → 3.5-flash → 2.5-flash on 429/5xx, `code: "quota"` error); 10 s chunks; threshold 0.006 and fail-open when the meter isn't running; canonical picker uses captions when the AI backup is under half their weight; OpenAI transcription off by flag `CONVERSATION_OPENAI_FALLBACK_ENABLED` and refused server-side (realtime route too). B wants transcription to stay free.
- Checks: 26 new/updated unit tests; real Gemini replay of synthetic English (clean + noisy) and Mandarin chunks through the lib; verify fast PASS, verify ui PASS (privacy/pilot known-failing). Preview deploy not done (blocked by permission check).
- Risks: free-tier Gemini may use inputs to improve Google products; stays free only while billing is off on that Google project. Conversation assist/extraction still use paid DeepSeek first.
- Same day, B: "ensure this entire setup stays free regardless". Added `app/src/lib/ai-cost-policy.ts` (FREE_AI_ONLY; paidProviderKey() returns "" for DEEPSEEK/MINIMAX/OPENAI keys) with a source-scan test that fails on any direct paid-key read or paid host outside listed files. Added `app/src/lib/gemini-free.ts` (model chain, thinking off/minimal, thought parts skipped, MAX_TOKENS treated as failure); conversation-assist, extract, draft-recipe, books analyze-principles and ai-extract now use it. Conversation assist throttled to one call per 20 s. AGENTS.md AI rule updated. Real free-tier extraction check: gemini-3.5-flash-lite, 13 ingredients / 7 steps, 1.6 s. verify fast PASS; verify ui PASS on retry (first retry lost the local server to an OOM kill from other sessions). Code cannot detect Google billing: keep billing off on the key's Google project. Prod keeps calling DeepSeek until this ships.
- Later the same day B allowed DeepSeek ("we have credits there"): PREPAID_PROVIDER_KEYS = DEEPSEEK_API_KEY, so DeepSeek stays first for text; OpenAI and MiniMax remain blocked. Released to production per B ("then go live").

## 2026-11-21 — Scratchpad finds ingredients in dictated steps (release-2026-11-21c)

- B: the natural-text scratchpad parsed steps but no ingredients from dictated prose. The local parser only read one-ingredient-per-line lists (not a regression; before 623e6c7 the paragraph became one "ingredient").
- Fix (B chose word list + AI button): with no ingredient list, `manual-recipe-parser.ts` builds one from the steps — measured mentions keep amounts (number/word number + unit + name), and names from `app/src/lib/ingredient-vocabulary.ts` (ingredient_catalog seed + ~300 extras + aliases, longest match first, unit words skipped when used as units) are added without amounts; generic repeats dropped. "Sort with AI" in the review step calls /api/capture/paste and rewrites the notes as Ingredients/Steps text with Undo. Also fixed "Cut the chicken into 4 pieces" being read as an ingredient.
- Results: chicken rice paragraph 0 → 14 ingredients, duck pasta 0 → 11.
- Checks: 28 parser/vocabulary tests (vocabulary test enforces catalog-seed sync); new e2e scratchpad-ai-sort (mocked AI); verify ui PASS.

## 2026-11-21 — Onboarding review + stress-test fixes (release-2026-11-21d)

- Source: tester onboarding review (6/10) and 11-minute stress test, both 21 Nov. Base prod-2026-11-21c.
- Security: ingredient/instruction PATCH routes did `.set(body)`; a user could move a row into any recipe via `recipeId`. Now whitelisted (`lib/patch-fields.ts`).
- Onboarding: closing an empty conversation/paste capture keeps the draft ("Untitled recipe", F1 draft model) instead of hard-deleting it; in-app confirm before discarding a spoken conversation; "Show start options" re-opens the welcome choices. Pilot checklist ticks from real actions (`lib/pilot-checklist.ts`: capture = live active recipe; shopping = list with items; goals = `weekly_goal_set` event). One dialog at a time after a cook (`afterLeftovers`). Loading skeletons instead of empty-state flashes; login form no longer waits on /api/auth/me. First-cook wizard plans tonight/tomorrow inline and passes mealPlanId to the cook.
- Stress test: in-app ConfirmDialog/useConfirm; recipe delete optimistic with toasts; owner-only book delete. Batch randomise + undo routes (one household activity entry; undo only deletes the caller's own rows). Plan caches invalidated after cooking; "Tonight" only for today's dinner; deduction sheet skipped when nothing tracked. Step autosave (`lib/step-autosave.ts`: debounce, per-step order, keepalive flush on pagehide, beforeunload). Goal saves on tap. Log cook defaults to newest version. Local typo-tolerant search (`lib/recipe-search.ts`); debug queries only with ?debug=1. `?view=` URL sync (`lib/view-url.ts`). No "units" word without a unit; all step times kept.
- Checks: verify ui PASS (38 Playwright, privacy/pilot known-failing local Edge setImmediate artifact).
- Follow-ups: ingredient edits are still blur-only (docket mychelin-ingredient-autosave); parser duplicate/comma fixes wait on the uncommitted manual-recipe-parser WIP in the main checkout; login returnTo does not allow /app?view=; async capture packet docs/work-packets/async-capture.md needs B's decisions.

## 2026-11-08 - Retry stale libsql HTTP connections in Node

- Added `app/src/db/resilient-fetch.ts`: cross-fetch with exactly one retry for thrown ECONNRESET/EPIPE/UND_ERR_SOCKET or socket-close messages; Request bodies are cloned before the first attempt. HTTP responses and unrelated errors are never retried. `VERCEL=1` omits the fetch override.
- Wired the option into `app/src/db/index.ts`, `app/src/db/ensure-schema.ts`, `app/src/app/api/admin/migrate-versions/route.ts`, and `app/e2e/helpers.ts`; added `app/src/db/resilient-fetch.test.ts` (22 cases, including native/cross-fetch Request bodies).
- Validation: `tsc --noEmit -p .` passed; `VITEST_MAX_WORKERS=2 vitest run` passed (50 files, 418 tests); `git diff --check` passed. No build, Playwright, env-file reads, remote DB access, commit, push, or deployment. Transport behavior verified with injected fetches; no live Turso verification performed.


## 2026-11-22 — Security batch 1 + Sunday week fix (release-2026-11-21e)

- Source: three read-only security reviews (authorization, auth/uploads/AI, deps/ops) on 21 Nov.
- Recipe PATCH (`api/recipes/[id]`) spread the body into `.set()`: any user could set `userId`/`bookId` to plant or steal recipes. Now `RECIPE_PATCH_FIELDS` whitelist (`lib/patch-fields.ts`); a non-null `bookId` needs owner/editor membership of that book.
- next 16.1.6 → 16.4.6 (critical: request smuggling, Server Actions CSRF bypass, DoS); drizzle-orm ^0.45.4; `cross-fetch` declared; `npm audit --omit=dev` = 0. `eslint-plugin-react-hooks` pinned to 7.0.1 via overrides (7.1.1 adds React Compiler lint errors repo-wide; revisit separately).
- Admin (`lib/admin-auth.ts`) now also requires `users.emailVerified` read from the DB. If B is locked out: sign in with Google once with the admin address.
- Per-user AI limits (`lib/ai-rate-limit.ts`): `ai` 40/h + 400/day, transcription 240/h + 900/day, share beautify 10/h per token + 20/h per IP. Fails open if the limiter DB errors.
- Uploads (`lib/upload-validation.ts`): magic-byte allowlist (jpeg/png/webp/heic/heif; webm/ogg/mp4/mpeg/aac/wav), 10 MB / 25 MB caps, server-built names, explicit contentType, `addRandomSuffix`.
- Bug found by verify on a Sunday: Shopping list and view-cache week range jumped to NEXT week on Sundays (`getDay()` 0). Fixed with `lib/week-start.ts`; planner was already correct.
- Checks: verify ui PASS on Sunday (38 Playwright).
- Batch 2 (not done): account pre-hijack via Google linking, session revocation, SSRF in capture/url, household join codes, security headers, Google consent copy.

## 2026-11-22 — Security batch 2 (release-2026-11-22)

- `users.token_version` (drizzle/0034, additive, created at runtime by `ensureUserTokenVersionColumn`): JWT carries `tv`; `getCurrentUser` reads the user row and rejects a mismatch (missing `tv` = 0, so old cookies stay valid). Bumped by password change/reset and POST /api/auth/logout-all ("Sign out of all other devices" in Profile). Fails closed: a DB error reads as signed out.
- Google linking to an unverified password account replaces the password hash and bumps the version (pre-hijack fix). Password-only users lose their password on first Google sign-in (B accepted 2026-11-22). Follow-up: verify email at sign-up.
- Join codes 8 chars, rotate on leave/remove (not on delete), rate-limited, reactivation only by a former admin.
- capture/url SSRF guard (`lib/safe-url.ts`), manual redirects. DNS rebinding not blockable on the edge.
- Security headers in next.config.ts; CSP Report-Only (enforcing needs nonces).
- `db/resilient-fetch.ts` now unpacks any Request-like and calls native fetch: cross-fetch rejected Next's Requests ("Only absolute URLs") and native fetch rejects cross-fetch's ("[object Request]").
- Checks: verify ui PASS (38), preview smoke 34/34, logout-all probe (other device 401, this device 200).

## 2026-11-24 — Email verification at sign-up (release-2026-11-24)

- email_verification_tokens (drizzle/0035, runtime `ensureEmailVerificationTokensTable`): 24 h, single-use, SHA-256-hashed links (`lib/email-verification.ts`). Sign-up sends one; Profile shows a quiet notice with Resend (3/h per user, 10/h per IP).
- `/verify-email` renders a "Confirm my email" button; only POST /api/auth/verify-email redeems the token (mail scanners that open links must not verify a squatter's account).
- Password reset now also sets email_verified (keeps its token_version bump).
- Dark until a real sender exists: `canEmailAnyAddress()` needs RESEND_API_KEY and RESEND_FROM_EMAIL. Prod and preview have no RESEND_FROM_EMAIL, so mail goes from onboarding@resend.dev, which (per Resend, unconfirmed here) only delivers to the account owner — password-reset emails likely reach only B. Docket: mychelin-email-sender-domain.
- `clientEmailVerified()` reports the flag the same way in signup, login and /me (undefined while dark).
- Checks: verify ui PASS (38), preview smoke 34/34 on 0dac73e; signup/resend/verify probes on 95ee9a2.

## 2026-11-24 — Legal pages, support contact, health endpoint (release-2026-11-24b)

- `/privacy` and `/terms` (draft for B's review, not legal advice) linked from the landing footer, sign-up ("By creating an account you agree…") and Profile → Help. `SUPPORT_EMAIL` = mychelin@googlegroups.com in `lib/legal.ts` (members-only Google Group: a contact address, not a Resend sender). Bump `LEGAL_UPDATED` when either page changes. DMCA agent still unset (on hold).
- The notice states what the code does: no delete-my-account or export (handled by email), AI processing by Google free-tier Gemini and DeepSeek (China), data in Japan/US, share links and blob URLs open to anyone with the address, deleted recipes leave blob files.
- `GET /api/health` (edge, `select 1`, 503 on DB failure). VPS monitor `~/chief/alerts/mychelin-health.sh` every 5 min via `cron-alert.sh` (curl only; 11 MB, 0.1 s CPU); DOWN after 2 failures, reminder every 6 h, RECOVERED once. Depends on the VPS: B to add an external uptime monitor (docket mychelin-external-uptime).
- Follow-ups: docket mychelin-deletion-gap (account delete, export, delete blobs on recipe delete, purge rate-limit/usage rows).
- Checks: verify ui PASS (38).

## 2026-11-24 — Account deletion, data export, recipe blob clean-up, retention (branch deletion-gap, uncommitted)

- POST `/api/account/delete` (edge; password, or exact email for authProvider "google"; 5/h per user) → `lib/account-deletion.ts`. Idempotent steps, users row last so a failed run can be retried. FK audit against the staging DDL is at the top of the file: NO ACTION refs (shared_to_household_by, changed_by, ticked_by/moved_by, book_recipes.added_by) are nulled/re-credited first; household rows that would cascade away from others are handed to a successor or set NULL; sole-member households are purged at once. usage_events kept with user_id NULL.
- GET `/api/account/export` (edge, JSON attachment, one db.batch) → `lib/account-export.ts`; no hashes/tokens/googleSub/push keys/share tokens.
- `lib/blob-cleanup.ts`: recipe DELETE collects blob URLs, deletes rows, then `del()`s files; URLs still used by another row (forks copy imageUrl) are kept; never throws.
- `lib/retention.ts` runs in the dispatch cron: rate limits 2 d after window end, reset/verify links 7 d after use/expiry, usage_events > 12 months.
- Leave now promotes the earliest-joined member when the last admin leaves (`promoteSuccessorAdmin`).
- Profile “Your data” (`AccountDataSection`), `/account-deleted`, privacy/terms rewritten to match, FEATURES.md entry account-data.
- Tests use `src/test/full-schema-db.ts` (drizzle-kit generated schema, FKs on, prod book_tips quirk). The delete suite also passed once against `.verify/cache/schema.sql`.
- Risk: prod book_tips points at a missing recipe_books table; a legacy tip by a user would block their deletion (none writable today).

## 2026-11-25 — Session read survives one transient DB error (release-2026-11-25)

- Prod smoke on 24 Nov saw /api/auth/me return 401 right after signup while pages accepted the same cookie. Vercel logs: `schemaSnapshot: SERVER_ERROR: Server returned HTTP status 502` on a cold instance. Not replica lag (single Turso instance, aws-ap-northeast-1).
- `getCurrentUser` now queries users directly; `ensureUserTokenVersionColumn` runs only on a "no such column … token_version" error. One retry after 150 ms on other errors; two failures still fail closed. `schemaSnapshot` no longer caches a failed batch.
- Tests: `app/src/lib/auth-transient.test.ts` (5). Logs: `vercel logs --project mychelin --environment production --no-branch --no-follow --query "<text>"` under `capped` works for searching prod runtime logs.

## 2026-11-25 — Ingredient autosave + paste-parser clean-up (release-2026-11-25b)

- Shared autosave core `lib/autosave-queue.ts`; `lib/step-autosave.ts` is a wrapper (API unchanged); `lib/ingredient-autosave.ts` for name/quantity/unit/quantityText/notes. Debounce 800 ms, one PATCH per ingredient with only changed fields, ordered per row, keepalive flush on pagehide/hidden/unload/recipe switch/leaving edit mode, beforeunload warning, "Not saved — retry". Never saves an empty name.
- Not covered: the add-ingredient form still saves on blur; the approximate toggle can double-send on fast taps.
- Parser: prep fragments after a comma become notes ("1 onion, chopped"); `lib/ingredient-dedupe.ts` merges same name + same unit (no conversions) in the local parser and on AI paste/url results; Note:/Tip:/Enjoy lines go to unclassified; a final short verb-less, time-less, digit-less line moves to notes when there are 2+ steps.
- The main checkout's uncommitted manual-recipe-parser draft (21 Nov) is superseded by what shipped; B may discard it.
- Checks: verify ui PASS (38); 30 autosave + 41 parser tests.

## 2026-11-26 — Reset-email error logging + combined admin lists (release-2026-11-26)

- The Resend SDK returns a refused send as `{ error }` (no throw); `sendPasswordResetEmail` now logs `[email] Resend refused password reset email: <name> <message>` (never the link). `sendVerificationEmail` already handled it.
- Prod sender is still the fallback `Mychelin <onboarding@resend.dev>` (no RESEND_FROM_EMAIL; B has no domain), which only delivers to the Resend account owner. B is fine keeping Resend meanwhile.
- `adminEmails()` = union of ANALYTICS_ADMIN_EMAILS and ADMIN_EMAILS. B's address was added as ADMIN_EMAILS in Vercel on 2026-11-26 (it was already in ANALYTICS_ADMIN_EMAILS since June). Admin also needs email_verified: a completed password reset sets it.
- Repo is public: never commit personal email addresses (older entries above already contain one).

## 2026-11-12 - Baby foods S1 backend

- Added baby_profiles/baby_foods to app/src/db/schema.ts, additive app/drizzle/0034_baby_foods.sql, and ensureBabyFoodsTables with probe/index coverage in ensure-schema tests. BABY_FOODS_ENABLED is true and gates every baby endpoint before session/DB access.
- Added baby-starter-foods.ts (46 generic starter identities, typed groups/statuses, validation and missing-key helpers), baby-access.ts (owner or current live household membership), baby-foods-store.ts (atomic missing-only inserts and 300-item cap), and the profile, food collection/item and restore-starter API routes. No UI or authentication changes.
- Added pure validation/access tests and an in-memory API suite covering atomic opt-in/rollback, idempotent concurrent opt-in and restore, retained edits, household sharing/revocation, non-member 404s, cap enforcement, deletion without FK enforcement, migration uniqueness/cascades, and feature-flag/auth behavior. Initial focused run: 32 tests passed; feature-map check passed. Required fast verification evidence: .verify/last.json and .verify/logs/. Its initial sandbox attempt was blocked by Node spawnSync git EPERM; retried with the subprocess permission required by the runner.
- FEATURES.md now maps the backend under Profile & activity. Assumptions: first live household/own profile first, matching existing resolution; firstTriedAt uses YYYY-MM-DD or null; blank optional notes are empty strings; hold-back seasonings use the Other group and display by status (corrected in S2/S3); allergens are also marked on clearly identified hold-back items. The repeated starter item has separate group keys.
- No .env files read, external DB access, migrations applied externally, installs, dev servers, commits, pushes or deployments. Remaining follow-up: S2/S3 UI and preview validation under the parent rollout gate. Existing untracked work packet preserved.


### 2026-11-12 — Baby foods S2/S3 (Profile and editable list)
- Corrected S1 food-group typing/validation and starter data: six groups, with Other for seasonings and ungrouped hold-back items. Nuts and identifiable protein foods retain their existing groups; starter keys and restore semantics are unchanged. Updated backend regression tests and the earlier S1 wording. No migration or rewriting of existing user rows is needed for this type/value addition.
- Added `app/src/components/baby/` (shared React Query hook, Profile section, list/view, add/edit dialog and list rendering tests), connected only from `ProfileView.tsx`. Fresh accounts see the neutral Profile section; opt-in asks only birth month, then opens the list. Re-enabling a retained profile uses PATCH without another birth-month question. Shared access follows the existing API resolution. Disable retains data; confirmed deletion returns to Profile off state.
- Added `app/e2e/baby-foods.spec.ts`: fresh-account isolation, birth-month validation, starter visibility, custom Never item add/edit/remove, persistent notes/date/allergen, API error and draft retention, restore preserving edits, disable/re-enable/delete, household access, responsive widths and keyboard focus. `verify-screens.spec.ts` adds a synthetic baby-foods screenshot; verify screenshot cleanup includes it. Service worker cache bumped v14 → v15, with its cache-pruning test fixture updated. FEATURES.md and packet group order updated.
- Focused starter/API tests: 23 passed after reproducing the Other-group failures first; list component tests: 3 passed. TypeScript passed. Initial fast run found the cache-version test fixture needed the matching v15 bump (426 other tests passed); corrected it. Required complete verification evidence is `.verify/last.json`, step logs `.verify/logs/`, screenshot `.verify/shots/baby-foods.png`. UI verification uses schema DDL exported from this worktree plus the existing runtime-owned meal_plan_blocks unique index from ensure-schema.ts, supplied locally to avoid the normal staging schema request. The first UI run passed 33/35 tests: corrected the new test’s empty-library heading expectation (complete targeted flow then passed); the other failure exposed that missing index in the temporary fixture, with no planner application edits.
- Assumptions: the Other section hides until it has an Offer item; Hold back/Never sections use status regardless of group; retained data is available on re-enable. Synthetic fixtures only. No dependencies, .env reads, remote database access, commits, pushes or deployments. Local services are owned and stopped by verify's cleanup trap. Production and external migration rollout are intentionally unverified under this task's constraints.
- Final `bash scripts/verify.sh ui`: PASS at HEAD 962db149c4c069ed9680f2ab1ff0bc5731114dce (dirty worktree), 427 unit tests and all 35 mobile Playwright tests passed, zero flaky tests; production build/typecheck/lint/feature-map passed. Privacy/pilot smokes are classified by the unchanged runner as known-failing due to the previously reproduced local Edge setImmediate/bcrypt artifact. Opened the regenerated baby-foods screenshot and checked mobile layout; responsive/keyboard checks passed at 320/375/414/768/1280px. No application changes were made to address the local fixture’s planner index.

## 2026-11-28 — Baby fit UI wiring
- Added opt-in gated fit notes to recipe reading and cooking card, a portion banner at the matching Cook with me step, and a library summary/filter toggle. Added synthetic UI and E2E coverage; documented `/api/baby/fit` and rule traps in FEATURES.md.
- Files: `app/src/components/baby/BabyFitNote.tsx`, its test, `RecipeView.tsx`, `CookWithMeSession.tsx`, `CookingCard.tsx`, `RecipeSidebar.tsx`, `sidebar/RecipeListItem.tsx`, `app/e2e/baby-foods.spec.ts`, `FEATURES.md`.
- Checks: focused Vitest passed (4 files, 21 tests); capped `tsc --noEmit` passed; focused ESLint passed with only existing `<img>` warnings; `git diff --check` passed. `bash scripts/verify.sh fast` could not start because its report bootstrap hit `spawnSync git EPERM` (same result when run through `capped`).
- Follow-up: E2E coverage is authored but not run by the requested validation commands. Full fast-verifier typecheck/lint/all-tests/feature-map sequence was blocked before its first step by the git spawn restriction.

## 2026-12-25: photo-first dishes, plate collection, recorded chat (branch claude/photo-first)

- Library home is a collection of dishes on plates (`components/collection/`), plain names only. New `recipe_plates` table (0037, additive, lazily ensured). New dishes start photo → plate → name → recipe; a rule-based name check suggests clearer names and never blocks.
- Live conversation rewritten: records ~2.5-minute sections, transcribes with OpenAI `gpt-transcribe` (prepaid, daily caps) then Gemini, lets the user correct the text, then extracts. Live captions, chunk, whisper and realtime routes removed. B approved paid OpenAI for this on 2026-12-25.
- `seed-staging.mjs` now gives staging its own photo files under `uat/`, and skips voice clips and version photos. Before, deleting a photo in staging could delete the production file.
- Risks: dialect accuracy and iOS Safari section overlap untested on real devices. Host planner is a draft packet only.

## 2027-01-02: recipe history clean-up (branch claude/recipe-history)

- Root cause of the promote/definitive confusion: recipe_versions was a parallel copy; promote and "Set as definitive" only moved recipes.active_version_id, so the recipe on screen never changed.
- New `app/src/lib/recipe-history.ts` (applyToRecipe, recordCurrentRecipe). Keep this change (next-try/promote), Make this the recipe (attempts/promote), Restore (versions/<id>/rollback) and versions POST setActive now rewrite the ingredient/step rows and keep the replaced recipe in History. New POST history/snapshot on leaving edit mode.
- UI wording: History, Try next time, Keep this change / Drop it, Cooking log, I cooked this (two steps), Suggest tweaks (saves to Try next time), Make my own copy, "Copied from <title>". Packet: docs/work-packets/recipe-history-cleanup.md.
- Tests: lib/recipe-history.test.ts, api/recipes/[id]/history/history-routes.test.ts, e2e/recipe-history.spec.ts (phone).
- Risks: no schema change; old non-definitive versions show in History; autosaves do not create History entries.

## 2027-01-02: mobile checklist polish (branch claude/checklist-polish)

- Reflowed the first-cook mission card on phones, added bottom scroll clearance for the recipe FAB, simplified shopping progress and pluralized shopping count units, replaced planner meal emojis with lucide icons, removed the profile flame ornament, and removed the duplicate cooking-log heading while retaining the section label.
- Added `app/src/lib/shopping-units.ts` and its unit test; shopping API labels use the helper so generated quantities also pluralize.
- First-cook card: phone layout is a 3-column grid (icon, text, close) with the action under the text; one row from sm up.
- Checks: `bash scripts/verify.sh ui` PASS (typecheck, lint, 943 unit tests, 185 Playwright, privacy, pilot). Screenshots in `.verify/shots/` now render CJK dish names and emoji (Noto fonts added for the VPS user, not the repo).
- Recipe create/edit never links ingredients to the catalogue; the shopping list now resolves categories at read time instead (entry below).
- No schema or plate files touched. Preview only; not live.

## 2027-01-02: shopping list ingredient categories (branch claude/checklist-polish)

- Added a read-only category resolver for catalog name, vocabulary alias/plural, and unambiguous last-word matches. Shopping list generation loads catalog names/categories once and applies the resolver only when an ingredient has no linked category. Category headings capitalize their first letter for display.
- Added `app/src/lib/ingredient-category.test.ts`; no shopping-list route test exists. Ingredient save paths and schema remain unchanged.
- Validation: `bash scripts/verify.sh ui` PASS (220 Playwright, privacy, pilot); verify screenshot shows garlic under Aromatic, rice under Grain. Preview only; not live.

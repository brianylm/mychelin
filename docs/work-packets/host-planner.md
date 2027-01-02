# Work Packet Draft: Host Planner

Status: READY. Decisions locked with B on 2027-01-02.
Owner: Claude + B
Source: B, 2026-12-25.
Order: after the photo-first collection and recorded-chat capture ship.

## Product intent

Take the thinking out of hosting. Two ways in, one result: a menu that works together.

1. **"I'm hosting"**: B says how many people, plus preferences, allergies and no-gos (example: 6
   people, 1 can't take spicy, 1 eats no beef). Mychelin proposes a full assortment.
2. **"I'm making X"**: B names one dish. Mychelin proposes dishes that go with it.

## What makes a good assortment (B's words, made testable)

- **Belongs together**: same or matching cuisine and taste.
- **Different textures and methods**: not everything braised, not everything fried.
- **Safe for everyone**: an allergy or no-go removes the dish, or swaps it. A preference such as "not
  spicy" can be met by serving the chilli on the side, or by having enough dishes that person can eat.
- **Enough food**: dish count and portions scale with the number of people.
- **Cookable**: not every dish needs the wok or the last 10 minutes (assumption, not from B).

## What exists

- `lib/dish-type.ts`: meat, veg, egg, rice and noodles, from titles and ingredients.
- `lib/baby-fork.ts`: finds chilli, salty sauces and allergens in ingredients. Reusable pattern.
- `lib/dish-name.ts`: finds the dish named in "I'm making X".
- Meal groups already hold several dishes with a diner count, stations and prep timing, so an accepted
  menu can become a planned meal and a shopping list.
- Missing: cooking method (braised, fried, steamed, soup, raw), texture and spice level per dish.

## Hard constraints

- Allergies are checked by rules on the ingredient list, never by AI alone. A dish with no ingredient
  list shows "ingredients unknown" and is never marked safe.
- Guest names and allergies are health data about other people. Store the least possible.
- Text AI uses prepaid DeepSeek, or free-tier Gemini.

## Locked decisions (B, 2027-01-02)

1. **Dish source:** B's collection first; gaps (for example no vegetable dish) are filled with new
   ideas, each clearly labelled "New idea" and saveable as a recipe.
2. **Guests:** guest groups can be saved and reused ("the Tans: 6 people, 1 no beef, 1 no spicy").
   v1 safeguards, because this is health data about other people:
   - Store only a label B chooses, the headcount, and the no-go / preference list. No full names,
     no free-text medical notes.
   - Owner-only (not shared with the household in v1), included in Download my data and removed by
     Delete my account; one line on the privacy page.
   - A group can be edited or deleted at any time; typing a one-off group without saving stays
     possible.
3. **Preferences** (for example not spicy): that guest must be able to eat at least 2 of the main
   dishes, and spicy dishes get a "serve the chilli on the side" tip where the chilli is separable.
   Allergies and no-gos always remove or swap a dish.
4. **Menu size (generous):** 4 people: 4 dishes + rice. 6 people: 6 dishes + rice + soup.
   10 people: 8 dishes + rice + soup. Other sizes interpolate; B can add or remove a dish.

## v1 assumptions

- "Main dishes" excludes rice and soup when counting the 2-dish preference rule.
- A dish with no ingredient list is "ingredients unknown": never counted as safe for a guest with an
  allergy or no-go.
- New ideas come from the built-in recipe set first, then text AI (prepaid DeepSeek or free-tier
  Gemini), and pass the same rule-based allergy check.

## Suggested slices

1. Tag cooking method, spice and texture by rules, and let the user correct them.
2. "Goes with X" from the collection.
3. "I'm hosting" with people, no-gos and swap-one-dish.
4. Accept the menu into Plan and Shopping.

# Work Packet Draft: Host Planner

Status: NOT READY. Open decisions below must be settled with B before any code.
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

## Open decisions for B

1. Dishes come from: B's own collection only, or the collection plus new ideas clearly marked as new?
   Recommendation: collection first, new ideas to fill gaps.
2. Guests: typed fresh each time, or saved ("the Tans: no beef")? Recommendation: fresh in v1.
3. How firm is a preference: at least how many dishes must a non-spicy guest be able to eat?
4. Default size: how many dishes for 4, 6 and 10 people?

## Suggested slices

1. Tag cooking method, spice and texture by rules, and let the user correct them.
2. "Goes with X" from the collection.
3. "I'm hosting" with people, no-gos and swap-one-dish.
4. Accept the menu into Plan and Shopping.

// Built-in baby meal ideas for the opt-in baby foods feature.
//
// General weaning guidance only: no salt, sugar, honey, stock or salty sauces;
// foods soft enough to squash between finger and thumb; no whole nuts or whole
// round foods; eggs fully cooked; fish checked for bones. Every recipe must
// classify as "fits" against the starter list (see baby-recipes.test.ts), so
// ingredient names and steps avoid hold-back words. Adult tips are never shown
// to the fit classifier: they describe what the adults add after the baby's
// portion is served.

export type BabyStage = "6-8" | "9-11" | "12+";

export interface BabyRecipeIngredient {
  name: string;
  amount: string;
}

export interface BabyRecipe {
  key: string;
  title: string;
  summary: string;
  /** Youngest age in months this idea suits. */
  minMonths: 6 | 9;
  /** Starter-list keys this recipe introduces or repeats (matched by starterKey). */
  foods: string[];
  /**
   * Common allergens not covered by the starter list (e.g. dairy). Each counts
   * as new until a tried item on the family's list matches one of its aliases.
   */
  allergens?: string[];
  makes: string;
  time: string;
  ingredients: BabyRecipeIngredient[];
  steps: string[];
  serve: Record<BabyStage, string>;
  store: string;
  /** How the adults can eat the same food: seasoning goes on after the baby's share is out. */
  adultTip: string;
}

const STRIPS = "Finger-length strips about two fingers wide, so the baby can hold them in a fist.";
const PIECES = "Soft pea-size to grape-size pieces for the pincer grasp, plus a few strips.";
const BITES = "Bite-size pieces, same as the family plate.";

export const BABY_RECIPES: readonly BabyRecipe[] = [
  {
    key: "pork-carrot-patties",
    title: "Pork and carrot patties",
    summary: "Soft, juicy patties that hold together in a small fist.",
    minMonths: 6,
    foods: ["iron-pork-mince", "vegetable-carrot"],
    makes: "8 small patties",
    time: "25 min",
    ingredients: [
      { name: "Pork mince", amount: "200 g" },
      { name: "Carrot, finely grated", amount: "1 small" },
      { name: "Spring onion, finely chopped", amount: "1 stalk" },
      { name: "Cornflour", amount: "1 tbsp" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Mix the pork mince, grated carrot, spring onion and cornflour by hand for 1 minute until sticky.",
      "Shape into 8 flat oval patties about 1 cm thick.",
      "Pan-fry on medium-low heat with the oil, 4 minutes per side, until cooked through with no pink inside.",
      "Rest 3 minutes, then check the centre is soft before serving.",
    ],
    serve: {
      "6-8": "Cut each patty into 2 or 3 thick strips.",
      "9-11": "Break into small soft pieces; offer one whole patty to hold too.",
      "12+": BITES,
    },
    store: "Fridge 2 days. Freeze cooked patties up to 1 month; reheat until piping hot.",
    adultTip: "Mix a separate bowl of mince for the adults with light soy, sesame oil and white pepper, or brush adult patties with oyster sauce after the baby's are off the pan.",
  },
  {
    key: "chicken-sweet-potato-patties",
    title: "Chicken and sweet potato patties",
    summary: "Mashed sweet potato keeps the chicken moist and binds the patty.",
    minMonths: 6,
    foods: ["iron-chicken-thigh", "vegetable-sweet-potato"],
    makes: "10 small patties",
    time: "35 min",
    ingredients: [
      { name: "Chicken thigh, skinless and boneless", amount: "250 g" },
      { name: "Sweet potato", amount: "1 small (150 g)" },
      { name: "Garlic", amount: "1 clove" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Peel and cube the sweet potato, then steam for 12 minutes until very soft. Mash.",
      "Blitz or finely chop the chicken thigh with the garlic until it is a coarse mince.",
      "Mix the chicken with the mashed sweet potato and shape into 10 flat patties.",
      "Pan-fry on medium-low heat with the oil, 4 to 5 minutes per side, until cooked through.",
    ],
    serve: { "6-8": STRIPS, "9-11": PIECES, "12+": BITES },
    store: "Fridge 2 days. Freeze up to 1 month.",
    adultTip: "Serve the adults' patties with sambal or chilli sauce on the side, or season the adult half of the mix with salt and black pepper before shaping.",
  },
  {
    key: "braised-beef-broccoli",
    title: "Slow-braised beef strips with broccoli",
    summary: "Beef cooked long enough to fall apart, the best iron source on the list.",
    minMonths: 6,
    foods: ["iron-beef", "vegetable-broccoli"],
    makes: "4 baby portions plus adult portions",
    time: "2 h (mostly unattended)",
    ingredients: [
      { name: "Beef chuck or shin", amount: "400 g" },
      { name: "Onion, sliced", amount: "1" },
      { name: "Ginger, sliced", amount: "3 slices" },
      { name: "Broccoli florets", amount: "1 cup" },
      { name: "Water", amount: "600 ml" },
    ],
    steps: [
      "Cut the beef into thick finger-size strips along the grain.",
      "Put the beef, onion, ginger and water in a pot, bring to a boil, skim, then simmer covered for 90 minutes until the beef shreds with a fork.",
      "Steam the broccoli florets for 6 to 8 minutes until a fork slides in easily.",
      "Lift out the baby's beef and broccoli before anything else goes into the pot.",
    ],
    serve: {
      "6-8": "Large tender beef strips to suck and gnaw, and broccoli florets with a long stalk as a handle.",
      "9-11": "Shred the beef into small soft pieces; cut florets small.",
      "12+": BITES,
    },
    store: "Fridge 3 days. Freeze the beef in its cooking liquid up to 1 month.",
    adultTip: "After the baby's portion is out, add dark soy, star anise and a little rock sugar to the pot and simmer 20 minutes more for the adults.",
  },
  {
    key: "salmon-potato-patties",
    title: "Salmon and potato patties",
    summary: "Soft fish patties; a gentle first fish for most babies.",
    minMonths: 6,
    foods: ["iron-salmon", "carb-potato"],
    makes: "8 small patties",
    time: "30 min",
    ingredients: [
      { name: "Salmon fillet, skinless", amount: "200 g" },
      { name: "Potato", amount: "1 medium" },
      { name: "Spring onion, finely chopped", amount: "1 stalk" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Peel and cube the potato, then boil for 12 minutes until soft. Drain and mash.",
      "Steam the salmon for 8 to 10 minutes until it flakes. Flake it with your fingers and remove every bone.",
      "Mix the salmon, potato and spring onion, then shape into 8 flat patties.",
      "Pan-fry on medium-low heat with the oil, 3 minutes per side, until golden.",
    ],
    serve: { "6-8": STRIPS, "9-11": PIECES, "12+": BITES },
    store: "Fridge 1 day. Freeze up to 1 month.",
    adultTip: "Serve the adults' patties with lemon, salt and pepper or a spoon of mayonnaise.",
  },
  {
    key: "threadfin-pumpkin-porridge",
    title: "Threadfin and pumpkin porridge",
    summary: "Thick, spoonable porridge with flaked fish; good for spoon-feeding days.",
    minMonths: 6,
    foods: ["iron-threadfin", "vegetable-pumpkin", "carb-thick-porridge"],
    makes: "4 baby portions",
    time: "40 min",
    ingredients: [
      { name: "Rice", amount: "1/4 cup" },
      { name: "Water", amount: "3 cups" },
      { name: "Pumpkin, cubed", amount: "1 cup" },
      { name: "Threadfin fillet", amount: "120 g" },
      { name: "Ginger", amount: "1 slice" },
    ],
    steps: [
      "Rinse the rice, then simmer with the water and ginger for 25 minutes, stirring now and then.",
      "Add the pumpkin and simmer 10 minutes more until it breaks down.",
      "Steam the threadfin for 8 minutes. Flake it and remove every bone.",
      "Stir the fish into the porridge and remove the ginger. It should be thick enough to stay on a spoon.",
    ],
    serve: {
      "6-8": "On a preloaded spoon the baby can hold, or spoon-fed. Thick enough not to drip.",
      "9-11": "Thicker, with small fish flakes left whole for texture.",
      "12+": "Regular porridge texture.",
    },
    store: "Fridge 1 day. Freeze in ice-cube trays up to 1 month.",
    adultTip: "For the adults: add a dash of fish sauce or light soy, fried shallots and white pepper to their bowls.",
  },
  {
    key: "pork-chye-sim-porridge",
    title: "Minced pork and chye sim porridge",
    summary: "Classic home porridge, minus the seasoning.",
    minMonths: 6,
    foods: ["iron-pork-mince", "vegetable-chye-sim", "carb-thick-porridge"],
    makes: "4 baby portions",
    time: "40 min",
    ingredients: [
      { name: "Rice", amount: "1/4 cup" },
      { name: "Water", amount: "3 cups" },
      { name: "Pork mince", amount: "100 g" },
      { name: "Chye sim leaves, finely chopped", amount: "1 handful" },
    ],
    steps: [
      "Rinse the rice, then simmer with the water for 25 minutes, stirring now and then.",
      "Roll the pork mince into tiny pinches and drop them into the porridge. Simmer 8 minutes.",
      "Stir in the chopped chye sim and cook 3 minutes until very soft.",
      "Break up any lumps of pork with the back of a spoon.",
    ],
    serve: {
      "6-8": "Thick porridge on a preloaded spoon, or spoon-fed.",
      "9-11": "Leave small soft pork pieces whole.",
      "12+": "Regular porridge texture.",
    },
    store: "Fridge 1 day. Freeze up to 1 month.",
    adultTip: "Scoop the baby's bowl first, then season the pot for the adults with light soy, sesame oil and a century egg or salted egg on top.",
  },
  {
    key: "spinach-omelette-strips",
    title: "Spinach omelette strips",
    summary: "A fully cooked omelette cut into strips; a simple way to introduce egg.",
    minMonths: 6,
    foods: ["iron-egg"],
    makes: "1 omelette (2 baby portions)",
    time: "10 min",
    ingredients: [
      { name: "Egg", amount: "2" },
      { name: "Spinach leaves, finely chopped", amount: "1 small handful" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Whisk the eggs and stir in the chopped spinach.",
      "Cook in an oiled pan on low heat, covered, for 4 minutes.",
      "Flip and cook 2 minutes more until fully set with no wet patches.",
      "Cool, then cut into strips.",
    ],
    serve: { "6-8": STRIPS, "9-11": "Small squares plus a few strips.", "12+": BITES },
    store: "Fridge 1 day. Best fresh.",
    adultTip: "Make the adults' omelette from the same eggs with salt, pepper and a little cheese, or top with chilli sauce.",
  },
  {
    key: "steamed-egg-zucchini",
    title: "Steamed egg with zucchini",
    summary: "Silky steamed egg, spoonable and fully set.",
    minMonths: 6,
    foods: ["iron-egg", "vegetable-zucchini"],
    makes: "2 baby portions",
    time: "20 min",
    ingredients: [
      { name: "Egg", amount: "2" },
      { name: "Water", amount: "150 ml" },
      { name: "Zucchini, finely grated", amount: "2 tbsp" },
    ],
    steps: [
      "Whisk the eggs with the water and strain into a heatproof bowl.",
      "Stir in the grated zucchini and cover the bowl with a plate.",
      "Steam on low heat for 12 to 15 minutes until fully set in the centre.",
      "Cool until just warm.",
    ],
    serve: {
      "6-8": "Spoon-fed or on a preloaded spoon.",
      "9-11": "Spoon, or cut into soft cubes for the baby to pick up.",
      "12+": "Same as the family dish.",
    },
    store: "Fridge 1 day.",
    adultTip: "Steam a second bowl for the adults and top with light soy and sesame oil after cooking.",
  },
  {
    key: "tofu-carrot-fingers",
    title: "Baked tofu and carrot fingers",
    summary: "Firm tofu baked with grated carrot; easy to grip.",
    minMonths: 6,
    foods: ["iron-tofu", "vegetable-carrot"],
    makes: "12 fingers",
    time: "30 min",
    ingredients: [
      { name: "Firm tofu", amount: "300 g" },
      { name: "Carrot, finely grated", amount: "1 small" },
      { name: "Rolled oats, blitzed", amount: "3 tbsp" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Press the tofu in a clean towel for 10 minutes to remove water, then mash it.",
      "Mix in the grated carrot and blitzed oats.",
      "Press into an oiled tray about 1.5 cm thick.",
      "Bake at 190°C for 20 minutes until set and golden at the edges. Cool, then cut into fingers.",
    ],
    serve: { "6-8": STRIPS, "9-11": PIECES, "12+": BITES },
    store: "Fridge 2 days. Freeze up to 1 month.",
    adultTip: "Drizzle the adults' fingers with sweet chilli or kecap manis, or dip them in sambal.",
  },
  {
    key: "cod-cauliflower-mash",
    title: "Cod and cauliflower mash",
    summary: "A soft mash that works on a spoon or as clumps to grab.",
    minMonths: 6,
    foods: ["iron-cod", "vegetable-cauliflower"],
    makes: "3 baby portions",
    time: "20 min",
    ingredients: [
      { name: "Cod fillet", amount: "120 g" },
      { name: "Cauliflower florets", amount: "1 cup" },
      { name: "Olive oil", amount: "1 tsp" },
    ],
    steps: [
      "Steam the cauliflower for 10 minutes until very soft.",
      "Steam the cod for 7 to 8 minutes until it flakes. Remove every bone.",
      "Mash the cauliflower with the olive oil, then fold in the fish flakes.",
    ],
    serve: {
      "6-8": "Preloaded spoon, or thick clumps the baby can scoop with a hand.",
      "9-11": "Leave the fish in larger soft flakes.",
      "12+": "Same as the family dish.",
    },
    store: "Fridge 1 day. Freeze up to 1 month.",
    adultTip: "Season the adults' mash with salt, pepper and parmesan, or serve the cod with soy and ginger.",
  },
  {
    key: "lentil-pumpkin-dhal",
    title: "Red lentil and pumpkin dhal",
    summary: "Mild, iron-rich and freezes well.",
    minMonths: 6,
    foods: ["vegetable-pumpkin"],
    makes: "6 baby portions",
    time: "30 min",
    ingredients: [
      { name: "Red lentils, rinsed", amount: "1/2 cup" },
      { name: "Pumpkin, cubed", amount: "1 cup" },
      { name: "Onion, finely chopped", amount: "1/2" },
      { name: "Garlic", amount: "1 clove" },
      { name: "Ground turmeric", amount: "1 pinch" },
      { name: "Ground cumin", amount: "1 pinch" },
      { name: "Water", amount: "2 cups" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Soften the onion and garlic in the oil for 3 minutes.",
      "Add the turmeric and cumin and stir for 30 seconds.",
      "Add the lentils, pumpkin and water. Simmer 20 minutes, stirring, until thick and the lentils break down.",
    ],
    serve: {
      "6-8": "Thick on a preloaded spoon, or spread on toast fingers.",
      "9-11": "Spoon, or as a dip for soft vegetable fingers.",
      "12+": "With rice, like the family.",
    },
    store: "Fridge 3 days. Freeze up to 2 months.",
    adultTip: "Temper mustard seeds, curry leaves and dried chilli in oil, then stir that into the adults' dhal with salt.",
  },
  {
    key: "beef-tomato-pasta",
    title: "Beef and tomato pasta",
    summary: "A simple ragu from fresh tomatoes; the whole family can eat it.",
    minMonths: 6,
    foods: ["iron-beef", "vegetable-tomato", "carb-pasta"],
    makes: "4 baby portions plus adult portions",
    time: "35 min",
    ingredients: [
      { name: "Beef mince", amount: "250 g" },
      { name: "Ripe tomatoes, skinned and chopped", amount: "4" },
      { name: "Onion, finely chopped", amount: "1/2" },
      { name: "Garlic", amount: "1 clove" },
      { name: "Pasta (fusilli or penne)", amount: "150 g" },
      { name: "Olive oil", amount: "1 tsp" },
    ],
    steps: [
      "Soften the onion and garlic in the olive oil for 3 minutes.",
      "Add the beef mince and cook, breaking it up, until no pink remains.",
      "Add the tomatoes and simmer 15 minutes until thick.",
      "Boil the pasta 2 minutes longer than the packet says, so it is extra soft. Drain and toss with the beef and tomato.",
    ],
    serve: {
      "6-8": "Large pasta shapes coated in the ragu; fusilli and penne are easy to grab.",
      "9-11": "Cut pasta in half; let the baby pick up pieces.",
      "12+": BITES,
    },
    store: "Fridge 2 days. Freeze the ragu up to 2 months.",
    adultTip: "Take the baby's portion out, then season the pot with salt, pepper, oregano and grated parmesan for the adults.",
  },
  {
    key: "banana-egg-pancakes",
    title: "Banana oat pancakes",
    summary: "Three ingredients, naturally sweet from the banana.",
    minMonths: 6,
    foods: ["fruit-banana", "iron-egg"],
    makes: "8 small pancakes",
    time: "15 min",
    ingredients: [
      { name: "Ripe banana", amount: "1" },
      { name: "Egg", amount: "1" },
      { name: "Rolled oats, blitzed", amount: "4 tbsp" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Mash the banana, then whisk in the egg and blitzed oats.",
      "Cook spoonfuls in an oiled pan on medium-low heat, 2 minutes per side, until fully set in the middle.",
      "Cool on a plate.",
    ],
    serve: { "6-8": STRIPS, "9-11": "Small pieces, or whole small pancakes.", "12+": BITES },
    store: "Fridge 2 days. Freeze up to 1 month.",
    adultTip: "Top the adults' pancakes with maple syrup or honey. Honey is not for babies under 12 months.",
  },
  {
    key: "pumpkin-rice-logs",
    title: "Pumpkin rice logs",
    summary: "Sticky rice mixed with pumpkin, shaped into easy-grip logs.",
    minMonths: 6,
    foods: ["vegetable-pumpkin", "carb-soft-rice-balls"],
    makes: "8 logs",
    time: "30 min",
    ingredients: [
      { name: "Cooked rice, soft and warm", amount: "1 cup" },
      { name: "Pumpkin, cubed", amount: "1/2 cup" },
    ],
    steps: [
      "Steam the pumpkin for 12 minutes until very soft. Mash.",
      "Mix the mashed pumpkin into the warm rice.",
      "With wet hands, press the rice into 8 logs about the length of an adult finger.",
    ],
    serve: {
      "6-8": "Whole logs, pressed firmly so they hold together.",
      "9-11": "Smaller pieces of log.",
      "12+": "Same as the family dish.",
    },
    store: "Fridge 1 day; cool cooked rice quickly and do not keep it warm.",
    adultTip: "Use the same pumpkin rice for adult onigiri with furikake or a pinch of salt.",
  },
  {
    key: "roast-sweet-potato-broccoli",
    title: "Roast sweet potato and broccoli fingers",
    summary: "Tray-roasted vegetables, soft inside.",
    minMonths: 6,
    foods: ["vegetable-sweet-potato", "vegetable-broccoli"],
    makes: "3 baby portions",
    time: "35 min",
    ingredients: [
      { name: "Sweet potato", amount: "1" },
      { name: "Broccoli florets with long stalks", amount: "6" },
      { name: "Olive oil", amount: "1 tbsp" },
    ],
    steps: [
      "Cut the sweet potato into thick wedges, the size of an adult finger.",
      "Toss the sweet potato and broccoli in the olive oil.",
      "Roast at 200°C for 25 to 30 minutes, turning once, until the wedges squash easily between finger and thumb.",
    ],
    serve: {
      "6-8": "Whole wedges, skin on for grip if soft. Florets held by the stalk.",
      "9-11": "Cut into soft chunks.",
      "12+": BITES,
    },
    store: "Fridge 2 days.",
    adultTip: "Roast the adults' tray with salt, paprika and garlic powder.",
  },
  {
    key: "avocado-toast-fingers",
    title: "Avocado toast fingers",
    summary: "A no-cook breakfast or snack.",
    minMonths: 6,
    foods: ["carb-toast-fingers", "fruit-avocado"],
    makes: "1 baby portion",
    time: "5 min",
    ingredients: [
      { name: "Bread", amount: "1 slice" },
      { name: "Ripe avocado", amount: "1/4" },
    ],
    steps: [
      "Toast the bread lightly; soft toast is easier for gums than very crisp toast.",
      "Mash the avocado and spread it thinly to the edges.",
      "Cut off the crusts and slice into 3 fingers.",
    ],
    serve: {
      "6-8": "Toast fingers.",
      "9-11": "Small squares.",
      "12+": BITES,
    },
    store: "Best fresh.",
    adultTip: "Season the adults' avocado with salt, chilli flakes and lime, and add a fried egg.",
  },
  {
    key: "peanut-oat-porridge",
    title: "Peanut butter oat porridge",
    summary: "A gentle way to introduce peanut: smooth peanut butter stirred into oats.",
    minMonths: 6,
    foods: ["fat-peanut-butter", "carb-thick-porridge"],
    makes: "1 baby portion",
    time: "10 min",
    ingredients: [
      { name: "Rolled oats", amount: "3 tbsp" },
      { name: "Water, breast milk or formula", amount: "120 ml" },
      { name: "Smooth peanut butter (100% peanuts)", amount: "1/2 tsp" },
    ],
    steps: [
      "Simmer the oats in the liquid for 4 minutes, stirring, until thick.",
      "Stir in the peanut butter until fully melted in. Never give peanut butter in a lump.",
      "Cool until just warm.",
    ],
    serve: {
      "6-8": "Preloaded spoon or spoon-fed. Offer early in the day so you can watch for a reaction.",
      "9-11": "Spoon.",
      "12+": "Spoon.",
    },
    store: "Best fresh.",
    adultTip: "The adults can have the same porridge with honey, banana and a pinch of salt.",
  },
  {
    key: "chicken-napa-soft-rice",
    title: "Chicken and napa cabbage soft rice",
    summary: "Soft rice with shredded chicken and cabbage, for the pincer stage.",
    minMonths: 9,
    foods: ["iron-chicken-thigh", "vegetable-napa-cabbage"],
    makes: "3 baby portions",
    time: "30 min",
    ingredients: [
      { name: "Chicken thigh, skinless and boneless", amount: "150 g" },
      { name: "Napa cabbage leaves, finely chopped", amount: "2" },
      { name: "Rice", amount: "1/3 cup" },
      { name: "Water", amount: "2 cups" },
      { name: "Ginger", amount: "1 slice" },
    ],
    steps: [
      "Poach the chicken thigh with the ginger in the water for 15 minutes until cooked through. Lift out and shred finely.",
      "Cook the rice in the same poaching water for 15 minutes until soft and slightly wet.",
      "Stir in the napa cabbage and shredded chicken and cook 3 minutes until the cabbage is very soft. Remove the ginger.",
    ],
    serve: {
      "6-8": "Not yet: wait for the pincer grasp.",
      "9-11": "On a tray for the baby to pick up, or on a spoon.",
      "12+": "Same as the family dish.",
    },
    store: "Fridge 1 day; cool cooked rice quickly.",
    adultTip: "Make the adults' bowl into chicken rice: add light soy, sesame oil, chilli and ginger sauce at the table.",
  },
  {
    key: "plain-egg-fried-rice",
    title: "Egg and carrot fried rice",
    summary: "Fried rice with no soy, for the pincer stage.",
    minMonths: 9,
    foods: ["iron-egg", "vegetable-carrot"],
    makes: "2 baby portions plus adult portions",
    time: "15 min",
    ingredients: [
      { name: "Cooked rice, day-old", amount: "2 cups" },
      { name: "Egg", amount: "2" },
      { name: "Carrot, finely diced", amount: "1 small" },
      { name: "Spring onion, finely chopped", amount: "1 stalk" },
      { name: "Cooking oil", amount: "1 tbsp" },
    ],
    steps: [
      "Steam or boil the diced carrot for 6 minutes until soft.",
      "Scramble the eggs in the oil until fully cooked, then break them into small pieces.",
      "Add the rice, carrot and spring onion and stir-fry 4 minutes until hot.",
      "Scoop out the baby's portion now, before anything else goes in.",
    ],
    serve: {
      "6-8": "Not yet: wait for the pincer grasp.",
      "9-11": "On a tray for the baby to pick up, or press into small clumps.",
      "12+": "Same as the family dish.",
    },
    store: "Fridge 1 day; reheat until piping hot.",
    adultTip: "After the baby's portion is out, add light soy, white pepper and a dash of fish sauce to the wok for the adults.",
  },
  {
    key: "mango-yoghurt",
    title: "Mango and yoghurt",
    summary: "A no-cook snack that introduces dairy.",
    minMonths: 6,
    foods: ["fruit-mango"],
    allergens: ["Dairy / yoghurt / milk"],
    makes: "1 baby portion",
    time: "5 min",
    ingredients: [
      { name: "Plain full-fat yoghurt (unsweetened)", amount: "3 tbsp" },
      { name: "Ripe mango", amount: "1/4" },
    ],
    steps: [
      "Cut two long spears from the mango, or mash a little into the yoghurt.",
      "Serve the yoghurt in a bowl or on a preloaded spoon, with the mango spears to hold.",
    ],
    serve: {
      "6-8": "Mango spears to hold; yoghurt on a preloaded spoon.",
      "9-11": "Small soft mango pieces stirred into the yoghurt.",
      "12+": "Same as the family dish.",
    },
    store: "Best fresh.",
    adultTip: "The adults can add granola and honey to theirs.",
  },
  {
    key: "pear-oat-fingers",
    title: "Steamed pear and oat fingers",
    summary: "Soft baked oat fingers sweetened only with pear.",
    minMonths: 6,
    foods: ["fruit-steamed-pear"],
    makes: "10 fingers",
    time: "35 min",
    ingredients: [
      { name: "Pear", amount: "1" },
      { name: "Rolled oats", amount: "1 cup" },
      { name: "Cooking oil", amount: "1 tbsp" },
      { name: "Ground cinnamon", amount: "1 pinch" },
    ],
    steps: [
      "Peel, core and chop the pear, then steam for 8 minutes until soft. Mash.",
      "Mix the mashed pear with the oats, oil and cinnamon. Rest 5 minutes.",
      "Press into a lined tray about 1.5 cm thick.",
      "Bake at 180°C for 20 minutes until set. Cool fully, then cut into fingers.",
    ],
    serve: { "6-8": STRIPS, "9-11": PIECES, "12+": BITES },
    store: "Airtight 2 days. Freeze up to 1 month.",
    adultTip: "Drizzle the adults' fingers with honey or add chopped nuts to a separate adult tray.",
  },
  {
    key: "chicken-zucchini-fritters",
    title: "Chicken and zucchini fritters",
    summary: "Soft fritters that hide a vegetable.",
    minMonths: 6,
    foods: ["iron-chicken-thigh", "vegetable-zucchini"],
    makes: "10 small fritters",
    time: "25 min",
    ingredients: [
      { name: "Chicken mince", amount: "200 g" },
      { name: "Zucchini, grated and squeezed dry", amount: "1/2" },
      { name: "Rolled oats, blitzed", amount: "3 tbsp" },
      { name: "Garlic, grated", amount: "1 clove" },
      { name: "Cooking oil", amount: "1 tsp" },
    ],
    steps: [
      "Mix the chicken mince, zucchini, oats and garlic.",
      "Shape into 10 flat fritters.",
      "Pan-fry on medium-low heat with the oil, 4 minutes per side, until cooked through.",
    ],
    serve: { "6-8": STRIPS, "9-11": PIECES, "12+": BITES },
    store: "Fridge 2 days. Freeze up to 1 month.",
    adultTip: "Serve the adults' fritters with sweet chilli or garlic chilli dip.",
  },
  {
    key: "salmon-broccoli-pasta",
    title: "Salmon and broccoli pasta",
    summary: "Flaked salmon and soft broccoli tossed through pasta.",
    minMonths: 6,
    foods: ["iron-salmon", "vegetable-broccoli", "carb-pasta"],
    makes: "3 baby portions plus adult portions",
    time: "20 min",
    ingredients: [
      { name: "Salmon fillet, skinless", amount: "150 g" },
      { name: "Broccoli florets", amount: "1 cup" },
      { name: "Pasta (penne or fusilli)", amount: "150 g" },
      { name: "Olive oil", amount: "1 tbsp" },
      { name: "Lemon zest", amount: "1 pinch" },
    ],
    steps: [
      "Boil the pasta 2 minutes longer than the packet says. Add the broccoli for the last 6 minutes.",
      "Steam the salmon for 8 to 10 minutes. Flake it and remove every bone.",
      "Drain the pasta and broccoli, then toss with the salmon, olive oil and lemon zest.",
    ],
    serve: {
      "6-8": "Large pasta shapes and florets held by the stalk, salmon flakes alongside.",
      "9-11": "Cut pasta and florets small.",
      "12+": BITES,
    },
    store: "Fridge 1 day.",
    adultTip: "After the baby's portion is out, season the adults' pasta with salt, pepper, chilli flakes and parmesan.",
  },
  {
    key: "steamed-pork-tofu-patty",
    title: "Steamed pork and tofu patty",
    summary: "The home-style steamed meat patty, made without soy sauce.",
    minMonths: 6,
    foods: ["iron-pork-mince", "iron-tofu"],
    makes: "1 plate (3 baby portions plus adult portions)",
    time: "25 min",
    ingredients: [
      { name: "Pork mince", amount: "250 g" },
      { name: "Soft tofu", amount: "150 g" },
      { name: "Spring onion, finely chopped", amount: "1 stalk" },
      { name: "Cornflour", amount: "1 tsp" },
    ],
    steps: [
      "Mash the tofu and mix it with the pork mince, spring onion and cornflour until sticky.",
      "Press into a shallow heatproof plate about 2 cm thick.",
      "Steam on high heat for 15 minutes until cooked through and the juices run clear.",
      "Cut out the baby's portion from one side before anything is poured over.",
    ],
    serve: { "6-8": STRIPS, "9-11": PIECES, "12+": BITES },
    store: "Fridge 2 days.",
    adultTip: "Pour light soy, sesame oil and fried shallot oil over the adults' side of the plate at the table.",
  },
];

export function babyAgeInMonths(birthMonth: string, now = new Date()): number {
  const [year, month] = birthMonth.split("-").map(Number);
  return now.getUTCFullYear() * 12 + now.getUTCMonth() - (year * 12 + month - 1);
}

export function babyStageForAge(months: number): BabyStage {
  if (months >= 12) return "12+";
  if (months >= 9) return "9-11";
  return "6-8";
}

export const BABY_STAGE_LABELS: Record<BabyStage, string> = {
  "6-8": "6–8 months",
  "9-11": "9–11 months",
  "12+": "12 months+",
};

export function findBabyRecipe(key: string): BabyRecipe | undefined {
  return BABY_RECIPES.find((recipe) => recipe.key === key);
}

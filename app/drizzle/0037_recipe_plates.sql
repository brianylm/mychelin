-- Plate design and photo framing for a dish in the collection.
-- Additive; mirrors ensureRecipePlatesTable in src/db/ensure-schema.ts.
CREATE TABLE IF NOT EXISTS `recipe_plates` (
	`recipe_id` integer PRIMARY KEY NOT NULL REFERENCES recipes(id) ON DELETE cascade,
	`plate` text NOT NULL,
	`photo_url` text,
	`offset_x` real NOT NULL DEFAULT 0,
	`offset_y` real NOT NULL DEFAULT 0,
	`zoom` real NOT NULL DEFAULT 1,
	`updated_at` text NOT NULL
);

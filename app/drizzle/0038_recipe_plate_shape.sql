-- Crop shape for a dish photo on a top-down plate (circle when NULL).
-- Additive; mirrors ensureRecipePlatesTable in src/db/ensure-schema.ts.
ALTER TABLE `recipe_plates` ADD COLUMN `shape` text;

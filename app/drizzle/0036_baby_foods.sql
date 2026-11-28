-- Opt-in profile and editable foods; mirrors ensureBabyFoodsTables.
CREATE TABLE IF NOT EXISTS `baby_profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL REFERENCES users(id) ON DELETE cascade,
	`household_id` integer REFERENCES households(id) ON DELETE cascade,
	`birth_month` text NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `baby_profiles_user_id_idx` ON `baby_profiles` (`user_id`);
CREATE TABLE IF NOT EXISTS `baby_foods` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`baby_profile_id` integer NOT NULL REFERENCES baby_profiles(id) ON DELETE cascade,
	`name` text NOT NULL,
	`food_group` text NOT NULL,
	`serve_note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'offer' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`allergen` integer DEFAULT 0 NOT NULL,
	`first_tried_at` text,
	`source` text DEFAULT 'custom' NOT NULL,
	`starter_key` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
CREATE INDEX IF NOT EXISTS `baby_foods_baby_profile_id_idx` ON `baby_foods` (`baby_profile_id`);

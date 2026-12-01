CREATE TABLE `admin_recovery_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`code_hash` varchar(255) NOT NULL,
	`used_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `admin_recovery_codes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `admin_sessions` ADD `pending_totp` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `admin_users` ADD `totp_secret` varchar(255);--> statement-breakpoint
ALTER TABLE `admin_users` ADD `totp_enabled_at` datetime;--> statement-breakpoint
ALTER TABLE `admin_recovery_codes` ADD CONSTRAINT `admin_recovery_codes_user_id_admin_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `admin_users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `admin_recovery_codes_user_idx` ON `admin_recovery_codes` (`user_id`);
CREATE TABLE `enquiries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`email` varchar(255) NOT NULL,
	`phone` varchar(32),
	`topic` varchar(120),
	`message` text NOT NULL,
	`source` varchar(60) NOT NULL DEFAULT 'contact_form',
	`status` enum('new','replied','closed') NOT NULL DEFAULT 'new',
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`handled_at` datetime,
	`handled_by` varchar(120),
	CONSTRAINT `enquiries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `newsletter_subscribers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(255) NOT NULL,
	`status` enum('pending','subscribed','unsubscribed') NOT NULL DEFAULT 'subscribed',
	`opt_in_level` enum('single_opt_in','confirmed_opt_in','unknown') NOT NULL DEFAULT 'single_opt_in',
	`token` varchar(64) NOT NULL,
	`source` varchar(60) NOT NULL DEFAULT 'footer',
	`consent_updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`confirmed_at` datetime,
	`unsubscribed_at` datetime,
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `newsletter_subscribers_id` PRIMARY KEY(`id`),
	CONSTRAINT `newsletter_subscribers_email_unique` UNIQUE(`email`),
	CONSTRAINT `newsletter_subscribers_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE INDEX `enquiries_status_created_idx` ON `enquiries` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `enquiries_email_idx` ON `enquiries` (`email`);--> statement-breakpoint
CREATE INDEX `newsletter_status_idx` ON `newsletter_subscribers` (`status`);
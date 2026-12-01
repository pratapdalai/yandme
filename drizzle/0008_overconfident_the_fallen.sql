CREATE TABLE `data_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(24) NOT NULL,
	`kind` enum('access','correction','erasure','grievance') NOT NULL DEFAULT 'erasure',
	`email` varchar(255) NOT NULL,
	`phone` varchar(32),
	`name` varchar(120),
	`detail` text,
	`status` enum('received','in_progress','completed','refused') NOT NULL DEFAULT 'received',
	`resolution_note` text,
	`handled_by` varchar(120),
	`handled_at` datetime,
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `data_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `data_requests_reference_unique` UNIQUE(`reference`)
);
--> statement-breakpoint
CREATE INDEX `data_requests_status_idx` ON `data_requests` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `data_requests_email_idx` ON `data_requests` (`email`);
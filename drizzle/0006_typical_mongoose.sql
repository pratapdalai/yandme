CREATE TABLE `rate_limits` (
	`bucket` varchar(160) NOT NULL,
	`window_start` datetime NOT NULL,
	`hits` int NOT NULL DEFAULT 0,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `rate_limits_bucket_window_start_pk` PRIMARY KEY(`bucket`,`window_start`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `idempotency_key` varchar(64);--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_idempotency_key_unique` UNIQUE(`idempotency_key`);--> statement-breakpoint
CREATE INDEX `rate_limits_expires_idx` ON `rate_limits` (`expires_at`);
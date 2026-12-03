ALTER TABLE `orders` ADD `payment_gateway` varchar(20);--> statement-breakpoint
ALTER TABLE `orders` ADD `gateway_order_id` varchar(64);--> statement-breakpoint
ALTER TABLE `orders` ADD `gateway_payment_id` varchar(64);--> statement-breakpoint
ALTER TABLE `orders` ADD `paid_at` datetime;--> statement-breakpoint
CREATE INDEX `orders_gateway_order_idx` ON `orders` (`gateway_order_id`);
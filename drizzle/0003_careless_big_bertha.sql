CREATE TABLE `cart_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cart_id` int NOT NULL,
	`variant_id` int NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`unit_price_paise` int NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `cart_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `carts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(64) NOT NULL,
	`customer_id` int,
	`email` varchar(255),
	`phone` varchar(20),
	`currency_code` varchar(3) NOT NULL DEFAULT 'INR',
	`shipping_address` json,
	`discount_code` varchar(60),
	`completed_at` datetime,
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `carts_id` PRIMARY KEY(`id`),
	CONSTRAINT `carts_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `customer_addresses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customer_id` int NOT NULL,
	`label` varchar(60),
	`full_name` varchar(240),
	`phone` varchar(20),
	`line1` varchar(240) NOT NULL,
	`line2` varchar(240),
	`city` varchar(120) NOT NULL,
	`state_name` varchar(120) NOT NULL,
	`pincode` varchar(12) NOT NULL,
	`country` varchar(2) NOT NULL DEFAULT 'IN',
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `customer_addresses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`phone_e164` varchar(20),
	`email` varchar(255),
	`first_name` varchar(120),
	`last_name` varchar(120),
	`state` enum('guest','enabled','invited','disabled') NOT NULL DEFAULT 'guest',
	`note` text,
	`tags` json,
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`deleted_at` datetime,
	CONSTRAINT `customers_id` PRIMARY KEY(`id`),
	CONSTRAINT `customers_phone_e164_unique` UNIQUE(`phone_e164`),
	CONSTRAINT `customers_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `inventory_reservations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`variant_id` int NOT NULL,
	`location_id` int NOT NULL,
	`quantity` int NOT NULL,
	`order_id` int,
	`line_item_id` int,
	`expires_at` datetime,
	`released_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `inventory_reservations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`type` varchar(60) NOT NULL,
	`from_value` varchar(60),
	`to_value` varchar(60),
	`message` text,
	`actor` varchar(120) NOT NULL DEFAULT 'system',
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `order_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_line_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`product_id` int,
	`variant_id` int,
	`name_snapshot` varchar(240) NOT NULL,
	`sku_snapshot` varchar(80) NOT NULL,
	`size_snapshot` varchar(60),
	`hsn_code_snapshot` varchar(12),
	`image_snapshot` varchar(255),
	`unit_price_paise` int NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`discount_total_paise` int NOT NULL DEFAULT 0,
	`tax_total_paise` int NOT NULL DEFAULT 0,
	`line_total_paise` int NOT NULL,
	`fulfilled_quantity` int NOT NULL DEFAULT 0,
	`refunded_quantity` int NOT NULL DEFAULT 0,
	`requires_shipping` boolean NOT NULL DEFAULT true,
	`taxable` boolean NOT NULL DEFAULT true,
	`metadata` json,
	CONSTRAINT `order_line_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_number` varchar(32) NOT NULL,
	`customer_id` int,
	`email` varchar(255),
	`phone` varchar(20),
	`channel` enum('web','whatsapp','instagram','manual') NOT NULL DEFAULT 'web',
	`status` enum('open','closed','cancelled') NOT NULL DEFAULT 'open',
	`financial_status` enum('pending','authorized','paid','partially_paid','partially_refunded','refunded','voided','expired') NOT NULL DEFAULT 'pending',
	`fulfillment_status` enum('unfulfilled','partial','fulfilled','on_hold','restocked') NOT NULL DEFAULT 'unfulfilled',
	`return_status` enum('no_return','return_requested','in_progress','returned','return_failed') NOT NULL DEFAULT 'no_return',
	`currency_code` varchar(3) NOT NULL DEFAULT 'INR',
	`taxes_included` boolean NOT NULL DEFAULT true,
	`subtotal_paise` int NOT NULL DEFAULT 0,
	`discount_total_paise` int NOT NULL DEFAULT 0,
	`shipping_total_paise` int NOT NULL DEFAULT 0,
	`tax_total_paise` int NOT NULL DEFAULT 0,
	`total_paise` int NOT NULL DEFAULT 0,
	`total_paid_paise` int NOT NULL DEFAULT 0,
	`total_refunded_paise` int NOT NULL DEFAULT 0,
	`shipping_address` json,
	`billing_address` json,
	`customer_note` text,
	`internal_note` text,
	`cancel_reason` varchar(120),
	`cancelled_at` datetime,
	`closed_at` datetime,
	`placed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_order_number_unique` UNIQUE(`order_number`)
);
--> statement-breakpoint
CREATE TABLE `tax_lines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`owner_type` enum('line_item','shipping','order') NOT NULL DEFAULT 'line_item',
	`owner_id` int,
	`title` varchar(60) NOT NULL,
	`rate_bp` int NOT NULL,
	`amount_paise` int NOT NULL,
	CONSTRAINT `tax_lines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_cart_id_carts_id_fk` FOREIGN KEY (`cart_id`) REFERENCES `carts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `carts` ADD CONSTRAINT `carts_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `customer_addresses` ADD CONSTRAINT `customer_addresses_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_reservations` ADD CONSTRAINT `inventory_reservations_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_reservations` ADD CONSTRAINT `inventory_reservations_location_id_stock_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `stock_locations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_reservations` ADD CONSTRAINT `inventory_reservations_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_events` ADD CONSTRAINT `order_events_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_line_items` ADD CONSTRAINT `order_line_items_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_line_items` ADD CONSTRAINT `order_line_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_line_items` ADD CONSTRAINT `order_line_items_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tax_lines` ADD CONSTRAINT `tax_lines_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cart_items_cart_idx` ON `cart_items` (`cart_id`);--> statement-breakpoint
CREATE INDEX `carts_completed_idx` ON `carts` (`completed_at`);--> statement-breakpoint
CREATE INDEX `carts_updated_idx` ON `carts` (`updated_at`);--> statement-breakpoint
CREATE INDEX `customer_addresses_customer_idx` ON `customer_addresses` (`customer_id`);--> statement-breakpoint
CREATE INDEX `customers_created_idx` ON `customers` (`created_at`);--> statement-breakpoint
CREATE INDEX `reservations_variant_idx` ON `inventory_reservations` (`variant_id`);--> statement-breakpoint
CREATE INDEX `reservations_order_idx` ON `inventory_reservations` (`order_id`);--> statement-breakpoint
CREATE INDEX `order_events_order_idx` ON `order_events` (`order_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `order_line_items_order_idx` ON `order_line_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `orders_status_placed_idx` ON `orders` (`status`,`placed_at`);--> statement-breakpoint
CREATE INDEX `orders_financial_idx` ON `orders` (`financial_status`);--> statement-breakpoint
CREATE INDEX `orders_customer_idx` ON `orders` (`customer_id`);--> statement-breakpoint
CREATE INDEX `orders_phone_idx` ON `orders` (`phone`);--> statement-breakpoint
CREATE INDEX `tax_lines_order_idx` ON `tax_lines` (`order_id`,`owner_type`);
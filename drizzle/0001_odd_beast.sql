CREATE TABLE `categories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(120) NOT NULL,
	`label` varchar(120) NOT NULL,
	`title` varchar(160) NOT NULL,
	`blurb` text,
	`image_path` varchar(255),
	`position` int NOT NULL DEFAULT 0,
	`seo_title` varchar(200),
	`seo_description` varchar(320),
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`deleted_at` datetime,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `inventory_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`variant_id` int NOT NULL,
	`sku` varchar(80) NOT NULL,
	`requires_shipping` boolean NOT NULL DEFAULT true,
	`metadata` json,
	CONSTRAINT `inventory_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_items_variant_id_unique` UNIQUE(`variant_id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_levels` (
	`id` int AUTO_INCREMENT NOT NULL,
	`inventory_item_id` int NOT NULL,
	`location_id` int NOT NULL,
	`stocked_quantity` int NOT NULL DEFAULT 0,
	`reserved_quantity` int NOT NULL DEFAULT 0,
	`incoming_quantity` int NOT NULL DEFAULT 0,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `inventory_levels_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_images` (
	`id` int AUTO_INCREMENT NOT NULL,
	`product_id` int NOT NULL,
	`variant_id` int,
	`path` varchar(255) NOT NULL,
	`alt` varchar(320),
	`position` int NOT NULL DEFAULT 0,
	`width` int,
	`height` int,
	CONSTRAINT `product_images_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_option_values` (
	`id` int AUTO_INCREMENT NOT NULL,
	`option_id` int NOT NULL,
	`value` varchar(60) NOT NULL,
	`position` int NOT NULL DEFAULT 0,
	CONSTRAINT `product_option_values_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_options` (
	`id` int AUTO_INCREMENT NOT NULL,
	`product_id` int NOT NULL,
	`name` varchar(60) NOT NULL,
	`position` int NOT NULL DEFAULT 0,
	CONSTRAINT `product_options_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `product_variants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`product_id` int NOT NULL,
	`title` varchar(120) NOT NULL,
	`sku` varchar(80) NOT NULL,
	`barcode` varchar(80),
	`position` int NOT NULL DEFAULT 0,
	`price_paise` int NOT NULL,
	`compare_at_price_paise` int,
	`inventory_policy` enum('deny','continue') NOT NULL DEFAULT 'deny',
	`taxable` boolean NOT NULL DEFAULT true,
	`weight_grams` int,
	`is_active` boolean NOT NULL DEFAULT true,
	`metadata` json,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`deleted_at` datetime,
	CONSTRAINT `product_variants_id` PRIMARY KEY(`id`),
	CONSTRAINT `product_variants_sku_unique` UNIQUE(`sku`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`handle` varchar(160) NOT NULL,
	`sku` varchar(60) NOT NULL,
	`title` varchar(200) NOT NULL,
	`summary` varchar(320),
	`description` text,
	`category_id` int,
	`status` enum('draft','active','archived') NOT NULL DEFAULT 'draft',
	`colour` varchar(120),
	`fabric` varchar(200),
	`hsn_code` varchar(12),
	`tax_rate_bp` int NOT NULL DEFAULT 500,
	`taxes_included` boolean NOT NULL DEFAULT true,
	`min_price_paise` int NOT NULL DEFAULT 0,
	`max_price_paise` int NOT NULL DEFAULT 0,
	`made_to_order` boolean NOT NULL DEFAULT false,
	`lead_time_days` int,
	`details` json,
	`care` json,
	`model_note` varchar(320),
	`badge` enum('new','bestseller','limited','last_few'),
	`featured` boolean NOT NULL DEFAULT false,
	`position` int NOT NULL DEFAULT 0,
	`seo_title` varchar(200),
	`seo_description` varchar(320),
	`metadata` json,
	`published_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`deleted_at` datetime,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_handle_unique` UNIQUE(`handle`),
	CONSTRAINT `products_sku_unique` UNIQUE(`sku`)
);
--> statement-breakpoint
CREATE TABLE `stock_locations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`address` json,
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `stock_locations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `variant_option_values` (
	`variant_id` int NOT NULL,
	`option_value_id` int NOT NULL,
	CONSTRAINT `variant_option_values_variant_id_option_value_id_pk` PRIMARY KEY(`variant_id`,`option_value_id`)
);
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_levels` ADD CONSTRAINT `inventory_levels_inventory_item_id_inventory_items_id_fk` FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_levels` ADD CONSTRAINT `inventory_levels_location_id_stock_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `stock_locations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_variant_id_product_variants_id_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_option_values` ADD CONSTRAINT `product_option_values_option_id_product_options_id_fk` FOREIGN KEY (`option_id`) REFERENCES `product_options`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_options` ADD CONSTRAINT `product_options_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_variants` ADD CONSTRAINT `product_variants_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `variant_option_values` ADD CONSTRAINT `vov_variant_fk` FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `variant_option_values` ADD CONSTRAINT `vov_option_value_fk` FOREIGN KEY (`option_value_id`) REFERENCES `product_option_values`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `categories_position_idx` ON `categories` (`position`);--> statement-breakpoint
CREATE INDEX `inventory_levels_item_location_idx` ON `inventory_levels` (`inventory_item_id`,`location_id`);--> statement-breakpoint
CREATE INDEX `product_images_product_idx` ON `product_images` (`product_id`,`position`);--> statement-breakpoint
CREATE INDEX `option_values_option_idx` ON `product_option_values` (`option_id`);--> statement-breakpoint
CREATE INDEX `product_options_product_idx` ON `product_options` (`product_id`);--> statement-breakpoint
CREATE INDEX `variants_product_idx` ON `product_variants` (`product_id`,`position`);--> statement-breakpoint
CREATE INDEX `products_status_category_idx` ON `products` (`status`,`category_id`);--> statement-breakpoint
CREATE INDEX `products_featured_idx` ON `products` (`featured`,`position`);--> statement-breakpoint
CREATE INDEX `products_price_idx` ON `products` (`min_price_paise`);--> statement-breakpoint
CREATE INDEX `vov_option_value_idx` ON `variant_option_values` (`option_value_id`);
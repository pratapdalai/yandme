CREATE TABLE `settings` (
	`setting_key` varchar(60) NOT NULL,
	`value` json,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_by` varchar(255),
	CONSTRAINT `settings_setting_key` PRIMARY KEY(`setting_key`)
);

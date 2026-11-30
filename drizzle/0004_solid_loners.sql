CREATE TABLE `job_runs` (
	`name` varchar(60) NOT NULL,
	`last_run_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`last_result` json,
	CONSTRAINT `job_runs_name` PRIMARY KEY(`name`)
);

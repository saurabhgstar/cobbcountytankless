CREATE TABLE `activity` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_name` varchar(120) NOT NULL,
	`action` varchar(60) NOT NULL,
	`detail` varchar(400) NOT NULL,
	`created_at` datetime(0) NOT NULL,
	CONSTRAINT `activity_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `content` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` varchar(20) NOT NULL,
	`slug` varchar(190) NOT NULL,
	`title` varchar(255) NOT NULL,
	`status` varchar(12) NOT NULL DEFAULT 'draft',
	`sort` int NOT NULL DEFAULT 0,
	`publish_at` datetime(0),
	`data` longtext NOT NULL,
	`seo` longtext NOT NULL,
	`created_at` datetime(0) NOT NULL,
	`updated_at` datetime(0) NOT NULL,
	CONSTRAINT `content_id` PRIMARY KEY(`id`),
	CONSTRAINT `content_type_slug` UNIQUE(`type`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `email_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recipient` varchar(300) NOT NULL,
	`reply_to` varchar(190),
	`subject` varchar(300) NOT NULL,
	`html` longtext NOT NULL,
	`kind` varchar(30) NOT NULL,
	`status` varchar(12) NOT NULL,
	`error` varchar(500),
	`attempts` int NOT NULL DEFAULT 0,
	`enquiry_id` int,
	`created_at` datetime(0) NOT NULL,
	`sent_at` datetime(0),
	CONSTRAINT `email_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `enquiries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ref` varchar(16) NOT NULL,
	`kind` varchar(20) NOT NULL,
	`name` varchar(120) NOT NULL,
	`email` varchar(190) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`service` varchar(190),
	`preferred_date` date,
	`time_window` varchar(40),
	`address` varchar(300),
	`message` longtext NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'new',
	`assigned_to` int,
	`source` varchar(300),
	`created_at` datetime(0) NOT NULL,
	CONSTRAINT `enquiries_id` PRIMARY KEY(`id`),
	CONSTRAINT `enquiries_ref_unique` UNIQUE(`ref`)
);
--> statement-breakpoint
CREATE TABLE `enquiry_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enquiry_id` int NOT NULL,
	`stored` varchar(80) NOT NULL,
	`original` varchar(190) NOT NULL,
	`size` int NOT NULL,
	CONSTRAINT `enquiry_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `enquiry_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enquiry_id` int NOT NULL,
	`user_name` varchar(120) NOT NULL,
	`body` longtext NOT NULL,
	`created_at` datetime(0) NOT NULL,
	CONSTRAINT `enquiry_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `google_reviews` (
	`id` varchar(64) NOT NULL,
	`author` varchar(190) NOT NULL,
	`rating` int NOT NULL,
	`text` longtext NOT NULL,
	`reviewed_at` varchar(40) NOT NULL,
	`url` varchar(500),
	`visible` boolean NOT NULL DEFAULT false,
	`fetched_at` datetime(0) NOT NULL,
	CONSTRAINT `google_reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(190) NOT NULL,
	`alt` varchar(300) NOT NULL DEFAULT '',
	`folder` varchar(80) NOT NULL DEFAULT '',
	`width` int NOT NULL,
	`height` int NOT NULL,
	`focal_x` int NOT NULL DEFAULT 50,
	`focal_y` int NOT NULL DEFAULT 50,
	`version` int NOT NULL DEFAULT 1,
	`size` int NOT NULL,
	`created_at` datetime(0) NOT NULL,
	CONSTRAINT `media_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(190) NOT NULL,
	`title` varchar(255) NOT NULL,
	`system` boolean NOT NULL DEFAULT false,
	`published` boolean NOT NULL DEFAULT false,
	`draft` longtext NOT NULL,
	`live` longtext NOT NULL,
	`seo` longtext NOT NULL,
	`updated_at` datetime(0) NOT NULL,
	`published_at` datetime(0),
	CONSTRAINT `pages_id` PRIMARY KEY(`id`),
	CONSTRAINT `pages_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`token_hash` varchar(64) NOT NULL,
	`user_id` int NOT NULL,
	`expires_at` datetime(0) NOT NULL,
	`used_at` datetime(0),
	CONSTRAINT `password_resets_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` varchar(100) NOT NULL,
	`hits` int NOT NULL,
	`reset_at` datetime(0) NOT NULL,
	CONSTRAINT `rate_limits_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `redirects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`from_path` varchar(300) NOT NULL,
	`to_path` varchar(500) NOT NULL,
	`permanent` boolean NOT NULL DEFAULT true,
	`hits` int NOT NULL DEFAULT 0,
	CONSTRAINT `redirects_id` PRIMARY KEY(`id`),
	CONSTRAINT `redirects_from_path_unique` UNIQUE(`from_path`)
);
--> statement-breakpoint
CREATE TABLE `revisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`page_id` int NOT NULL,
	`sections` longtext NOT NULL,
	`user_name` varchar(120) NOT NULL,
	`created_at` datetime(0) NOT NULL,
	CONSTRAINT `revisions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) NOT NULL,
	`user_id` int NOT NULL,
	`mfa_pending` boolean NOT NULL DEFAULT false,
	`mfa_tries` int NOT NULL DEFAULT 0,
	`csrf` varchar(64) NOT NULL,
	`ip` varchar(64),
	`agent` varchar(255),
	`created_at` datetime(0) NOT NULL,
	`last_seen` datetime(0) NOT NULL,
	`expires_at` datetime(0) NOT NULL,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` varchar(60) NOT NULL,
	`value` longtext NOT NULL,
	`updated_at` datetime(0) NOT NULL,
	CONSTRAINT `settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `stats` (
	`key` varchar(64) NOT NULL,
	`day` date NOT NULL,
	`kind` varchar(10) NOT NULL,
	`label` varchar(300) NOT NULL,
	`total` int NOT NULL DEFAULT 0,
	CONSTRAINT `stats_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(60) NOT NULL,
	`email` varchar(190) NOT NULL,
	`name` varchar(120) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`role` varchar(20) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`must_change_password` boolean NOT NULL DEFAULT false,
	`failed_attempts` int NOT NULL DEFAULT 0,
	`locked_until` datetime(0),
	`totp_secret` longtext,
	`totp_enabled` boolean NOT NULL DEFAULT false,
	`totp_last_step` bigint NOT NULL DEFAULT 0,
	`backup_codes` longtext,
	`created_at` datetime(0) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE INDEX `activity_created` ON `activity` (`created_at`);--> statement-breakpoint
CREATE INDEX `content_list` ON `content` (`type`,`status`,`sort`);--> statement-breakpoint
CREATE INDEX `email_created` ON `email_log` (`created_at`);--> statement-breakpoint
CREATE INDEX `enquiries_status` ON `enquiries` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `files_enquiry` ON `enquiry_files` (`enquiry_id`);--> statement-breakpoint
CREATE INDEX `notes_enquiry` ON `enquiry_notes` (`enquiry_id`);--> statement-breakpoint
CREATE INDEX `revisions_page` ON `revisions` (`page_id`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `stats_day` ON `stats` (`day`,`kind`);
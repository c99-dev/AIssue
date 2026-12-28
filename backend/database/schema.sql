-- AIssue 데이터베이스 구조. 비어 있는 데이터베이스에 한 번 실행한다.
-- 라이선스 설명은 이어서 licenseData.sql로 넣는다.

CREATE TABLE IF NOT EXISTS `users` (
  `user_id` BIGINT NOT NULL AUTO_INCREMENT,
  `github_user_id` BIGINT NOT NULL,
  `username` VARCHAR(255) NOT NULL,
  `avatar_url` VARCHAR(500) NULL,
  `email` VARCHAR(320) NULL,
  `refresh_token` CHAR(64) NULL COMMENT 'refresh token의 SHA-256 해시',
  `refresh_token_expires_at` TIMESTAMP NULL,
  `is_pro_plan` BOOLEAN NOT NULL DEFAULT FALSE,
  `pro_plan_activated_at` TIMESTAMP NULL COMMENT 'Pro 플랜 시작일 또는 마지막 갱신일',
  `pro_plan_expires_at` TIMESTAMP NULL COMMENT 'Pro 플랜 만료일',
  `is_email_notification` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '이메일 알림 전송 여부',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `UK_users_github_user_id` (`github_user_id`),
  UNIQUE KEY `UK_users_refresh_token` (`refresh_token`)
);

-- 날짜별로 세어 두면 월간 사용량을 초기화하는 작업이 따로 필요 없다.
CREATE TABLE IF NOT EXISTS `ai_usage` (
  `user_id` BIGINT NOT NULL,
  `usage_date` DATE NOT NULL COMMENT 'UTC 기준',
  `kind` ENUM('repository_analysis', 'issue_analysis', 'chat_message') NOT NULL,
  `used_count` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`user_id`, `usage_date`, `kind`),
  KEY `IX_ai_usage_date_kind` (`usage_date`, `kind`),
  CONSTRAINT `FK_ai_usage_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `licenses` (
  `license_spdx_id` VARCHAR(50) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `description_summary_html` TEXT NULL COMMENT '라이선스 특징과 의무사항 요약',
  `permissions_json` JSON NULL,
  `conditions_json` JSON NULL,
  `limitations_json` JSON NULL,
  PRIMARY KEY (`license_spdx_id`)
);

CREATE TABLE IF NOT EXISTS `repositories` (
  `repo_id` BIGINT NOT NULL AUTO_INCREMENT,
  `github_repo_id` BIGINT NOT NULL,
  `full_name` VARCHAR(255) NOT NULL,
  `description` TEXT NULL COMMENT '한국어로 옮긴 설명',
  `description_original` TEXT NULL COMMENT '번역한 원문. 바뀌었을 때만 다시 번역한다',
  `html_url` VARCHAR(500) NOT NULL,
  `default_branch` VARCHAR(255) NOT NULL DEFAULT 'main',
  `license_spdx_id` VARCHAR(50) NULL,
  `license_filename` VARCHAR(255) NULL,
  `readme_filename` VARCHAR(255) NULL,
  `readme_sha` CHAR(40) NULL COMMENT '요약한 README의 blob 해시. 바뀌었을 때만 다시 요약한다',
  `readme_summary_gpt` TEXT NULL,
  `star` INT UNSIGNED NOT NULL DEFAULT 0,
  `fork` INT UNSIGNED NOT NULL DEFAULT 0,
  `pr_total_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '열린 PR 수',
  `issue_total_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '열린 이슈 수',
  `analysis_status` ENUM('not_analyzed', 'analyzing', 'completed', 'failed') NOT NULL DEFAULT 'not_analyzed',
  `analysis_requested_by` BIGINT NULL COMMENT '이번 분석을 요청한 사용자. 실패하면 사용량을 돌려준다',
  `analysis_started_at` TIMESTAMP NULL,
  `analysis_completed_at` TIMESTAMP NULL COMMENT '분석이 끝난 시간(실패 포함)',
  `analysis_error_code` VARCHAR(50) NULL,
  `analysis_error_message` VARCHAR(500) NULL,
  `last_analyzed_at` TIMESTAMP NULL COMMENT '마지막으로 성공한 시간. 값이 있으면 질문과 이슈 분석을 할 수 있다',
  `analyzed_commit_sha` CHAR(40) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`repo_id`),
  UNIQUE KEY `UK_repositories_github_repo_id` (`github_repo_id`),
  KEY `IX_repositories_full_name` (`full_name`),
  CONSTRAINT `FK_repositories_licenses` FOREIGN KEY (`license_spdx_id`) REFERENCES `licenses` (`license_spdx_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `FK_repositories_requested_by` FOREIGN KEY (`analysis_requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS `repository_languages` (
  `repo_id` BIGINT NOT NULL,
  `language_name` VARCHAR(100) NOT NULL,
  `percentage` DECIMAL(5, 2) NOT NULL,
  `bytes_count` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`repo_id`, `language_name`),
  CONSTRAINT `FK_repository_languages_repositories` FOREIGN KEY (`repo_id`) REFERENCES `repositories` (`repo_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `issues` (
  `issue_id` BIGINT NOT NULL AUTO_INCREMENT,
  `repo_id` BIGINT NOT NULL,
  `github_issue_id` BIGINT NOT NULL,
  `github_issue_number` INT UNSIGNED NOT NULL,
  `title` VARCHAR(1000) NOT NULL,
  `body` LONGTEXT NULL,
  `author` VARCHAR(255) NULL COMMENT '탈퇴한 사용자의 이슈는 NULL',
  `state` ENUM('open', 'closed') NOT NULL DEFAULT 'open',
  `labels_json` JSON NULL COMMENT 'GitHub 라벨의 이름과 색',
  `html_url` VARCHAR(500) NOT NULL,
  `summary_gpt` TEXT NULL,
  `solution_suggestion_gpt` MEDIUMTEXT NULL,
  `analyzed_at` TIMESTAMP NULL COMMENT '값이 있으면 AI 분석 결과가 있다',
  `analyzed_commit_sha` CHAR(40) NULL,
  `created_at_github` TIMESTAMP NOT NULL,
  `updated_at_github` TIMESTAMP NOT NULL,
  PRIMARY KEY (`issue_id`),
  UNIQUE KEY `UK_issues_repo_number` (`repo_id`, `github_issue_number`),
  KEY `IX_issues_repo_state_created` (`repo_id`, `state`, `created_at_github`),
  CONSTRAINT `FK_issues_repositories` FOREIGN KEY (`repo_id`) REFERENCES `repositories` (`repo_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `recommended_code_snippets` (
  `recommendation_id` BIGINT NOT NULL AUTO_INCREMENT,
  `issue_id` BIGINT NOT NULL,
  `type` ENUM('file', 'snippet') NOT NULL,
  `file_path` VARCHAR(2048) NOT NULL,
  `github_url` VARCHAR(4096) NOT NULL COMMENT '분석한 커밋의 줄 링크',
  `start_line` INT UNSIGNED NULL,
  `end_line` INT UNSIGNED NULL,
  `code_snippet` MEDIUMTEXT NULL,
  `relevance_score` DECIMAL(5, 2) NULL COMMENT '이슈와 코드의 임베딩 유사도(0-100)',
  `explanation_gpt` TEXT NULL,
  PRIMARY KEY (`recommendation_id`),
  CONSTRAINT `FK_recommended_code_snippets_issues` FOREIGN KEY (`issue_id`) REFERENCES `issues` (`issue_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_tracked_repositories` (
  `user_id` BIGINT NOT NULL,
  `repo_id` BIGINT NOT NULL,
  `tracked_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_viewed_at` TIMESTAMP NULL COMMENT '사용자가 마지막으로 분석 결과를 본 시간',
  `is_favorite` BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (`user_id`, `repo_id`),
  CONSTRAINT `FK_user_tracked_repositories_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `FK_user_tracked_repositories_repositories` FOREIGN KEY (`repo_id`) REFERENCES `repositories` (`repo_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_recent_issues` (
  `user_id` BIGINT NOT NULL,
  `issue_id` BIGINT NOT NULL,
  `viewed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `issue_id`),
  CONSTRAINT `FK_user_recent_issues_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `FK_user_recent_issues_issues` FOREIGN KEY (`issue_id`) REFERENCES `issues` (`issue_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_pinned_issues` (
  `user_id` BIGINT NOT NULL,
  `issue_id` BIGINT NOT NULL,
  PRIMARY KEY (`user_id`, `issue_id`),
  CONSTRAINT `FK_user_pinned_issues_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `FK_user_pinned_issues_issues` FOREIGN KEY (`issue_id`) REFERENCES `issues` (`issue_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `chat_bot_conversations` (
  `conversation_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `repo_id` BIGINT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`conversation_id`),
  UNIQUE KEY `UK_chat_bot_conversations_user_repo` (`user_id`, `repo_id`),
  CONSTRAINT `FK_chat_bot_conversations_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `FK_chat_bot_conversations_repositories` FOREIGN KEY (`repo_id`) REFERENCES `repositories` (`repo_id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `chat_bot_messages` (
  `message_id` BIGINT NOT NULL AUTO_INCREMENT,
  `conversation_id` BIGINT NOT NULL,
  `sender_type` ENUM('Agent', 'User') NOT NULL,
  `content` TEXT NOT NULL,
  `sources_json` JSON NULL COMMENT '답변의 근거로 쓴 코드 위치',
  `timestamp` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`message_id`),
  CONSTRAINT `FK_chat_bot_messages_conversations` FOREIGN KEY (`conversation_id`) REFERENCES `chat_bot_conversations` (`conversation_id`) ON DELETE CASCADE
);

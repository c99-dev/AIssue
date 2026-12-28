-- 저장소를 미리 분석하지 않고 이슈마다 바로 분석하는 구조로 바꾼다.
-- 이전 버전으로 되돌릴 수 있게 예전 열과 테이블은 남긴다. 새 코드는 읽지 않는다.

ALTER TABLE `usage_counts` MODIFY `kind`
  ENUM('repository_analysis', 'issue_analysis', 'chat_message', 'policy_check') NOT NULL;

-- 결과는 항상 통째로 저장하고 읽으므로 항목마다 열을 두지 않는다.
CREATE TABLE `analyses` (
  `issue_id` BIGINT NOT NULL,
  `result_json` JSON NOT NULL COMMENT 'AI가 제출한 분석',
  `contribution_json` JSON NULL COMMENT '분석할 때 확인한 기여 조건',
  `commit_sha` CHAR(40) NOT NULL COMMENT '분석한 커밋',
  `issue_updated_at` TIMESTAMP NOT NULL COMMENT '분석한 이슈가 마지막으로 바뀐 시간',
  `is_example` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '로그인하지 않아도 볼 수 있는 예시',
  `analyzed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`issue_id`),
  CONSTRAINT `FK_analyses_issues` FOREIGN KEY (`issue_id`) REFERENCES `issues` (`issue_id`) ON DELETE CASCADE
);

INSERT INTO `analyses`
  (`issue_id`, `result_json`, `commit_sha`, `issue_updated_at`, `is_example`, `analyzed_at`)
SELECT
  a.issue_id,
  JSON_OBJECT(
    'summary', a.summary, 'discussion', '', 'cause', '', 'approach', a.solution, 'verification', '',
    'files', a.related_files_json, 'tests', JSON_ARRAY(), 'snippets', a.code_snippets_json,
    'changes', JSON_ARRAY(), 'changeStatus', 'none', 'steps', a.steps_json),
  a.commit_sha, i.updated_at_github, a.is_example, a.analyzed_at
FROM `issue_analyses` a
JOIN `issues` i ON i.issue_id = a.issue_id;

-- 대화는 사용자와 이슈마다 하나다.
CREATE TABLE `issue_messages` (
  `message_id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT NOT NULL,
  `issue_id` BIGINT NOT NULL,
  `role` ENUM('user', 'assistant') NOT NULL,
  `content` TEXT NOT NULL,
  `sources_json` JSON NULL COMMENT '답변의 근거로 쓴 코드 위치',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`message_id`),
  KEY `IX_issue_messages_user_issue` (`user_id`, `issue_id`, `message_id`),
  CONSTRAINT `FK_issue_messages_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `FK_issue_messages_issues` FOREIGN KEY (`issue_id`) REFERENCES `issues` (`issue_id`) ON DELETE CASCADE
);

-- 같은 기여 문서를 AI에게 다시 묻지 않는다. 문서가 바뀌면 해시도 바뀐다.
CREATE TABLE `contribution_policies` (
  `documents_hash` CHAR(64) NOT NULL COMMENT '문서 경로와 내용의 SHA-256 해시',
  `policy_json` JSON NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`documents_hash`)
);

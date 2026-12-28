-- 이슈 분석 결과를 issues와 recommended_code_snippets에서 한 테이블로 모은다.
-- 결과는 항상 통째로 저장하고 읽으므로 관련 파일과 코드는 JSON으로 둔다.
-- 이전 버전으로 되돌릴 수 있게 예전 열과 테이블은 남긴다. 새 코드는 읽지 않는다.
CREATE TABLE `issue_analyses` (
  `issue_id` BIGINT NOT NULL,
  `summary` TEXT NOT NULL,
  `solution` MEDIUMTEXT NOT NULL,
  `related_files_json` JSON NOT NULL COMMENT '관련 있는 순서',
  `code_snippets_json` JSON NOT NULL COMMENT '관련 있는 순서',
  `steps_json` JSON NOT NULL DEFAULT (JSON_ARRAY()) COMMENT 'AI가 검색하고 읽은 순서',
  `commit_sha` CHAR(40) NOT NULL COMMENT '분석한 커밋',
  `analyzed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `is_example` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '로그인하지 않아도 볼 수 있는 예시',
  PRIMARY KEY (`issue_id`),
  CONSTRAINT `FK_issue_analyses_issues` FOREIGN KEY (`issue_id`) REFERENCES `issues` (`issue_id`) ON DELETE CASCADE
);

-- JSON_ARRAYAGG는 순서를 정할 수 없어 GROUP_CONCAT으로 배열을 만든다.
SET SESSION group_concat_max_len = 16777216;

INSERT INTO `issue_analyses`
  (`issue_id`, `summary`, `solution`, `related_files_json`, `code_snippets_json`, `commit_sha`, `analyzed_at`)
SELECT
  i.issue_id,
  i.summary_gpt,
  i.solution_suggestion_gpt,
  CAST(CONCAT('[', COALESCE(GROUP_CONCAT(
    IF(s.type = 'file', JSON_OBJECT('path', s.file_path, 'githubUrl', s.github_url), NULL)
    ORDER BY s.recommendation_id), ''), ']') AS JSON),
  CAST(CONCAT('[', COALESCE(GROUP_CONCAT(
    IF(s.type = 'snippet', JSON_OBJECT(
      'path', s.file_path, 'githubUrl', s.github_url,
      'startLine', s.start_line, 'endLine', s.end_line,
      'code', s.code_snippet, 'explanation', s.explanation_gpt), NULL)
    ORDER BY s.recommendation_id), ''), ']') AS JSON),
  i.analyzed_commit_sha,
  i.analyzed_at
FROM `issues` i
LEFT JOIN `recommended_code_snippets` s ON s.issue_id = i.issue_id
WHERE i.analyzed_at IS NOT NULL
  AND i.summary_gpt IS NOT NULL
  AND i.solution_suggestion_gpt IS NOT NULL
  AND i.analyzed_commit_sha IS NOT NULL
GROUP BY i.issue_id;

ALTER TABLE `repositories` ADD COLUMN `readme_summary` TEXT NULL COMMENT 'AI가 만든 한국어 요약' AFTER `readme_summary_gpt`;
UPDATE `repositories` SET `readme_summary` = `readme_summary_gpt`, `updated_at` = `updated_at`;

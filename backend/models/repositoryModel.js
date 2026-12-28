import Database from '../database/database.js';

// 이슈가 속한 저장소를 저장하고 번호를 돌려준다. 이름이 바뀌어도 GitHub 번호로 찾는다.
async function save({ githubRepoId, fullName, htmlUrl }) {
  const { insertId } = await Database.query(
    `INSERT INTO repositories (github_repo_id, full_name, html_url)
     VALUES (?, ?, ?) AS new
     ON DUPLICATE KEY UPDATE
       repo_id = LAST_INSERT_ID(repo_id),
       full_name = new.full_name, html_url = new.html_url`,
    [githubRepoId, fullName, htmlUrl]
  );
  return insertId;
}

export default { save };

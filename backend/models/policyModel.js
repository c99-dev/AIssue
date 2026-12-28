import Database from '../database/database.js';

async function find(documentsHash) {
  const [row] = await Database.query(
    'SELECT policy_json FROM contribution_policies WHERE documents_hash = ?',
    [documentsHash]
  );
  return row?.policy_json ?? null;
}

async function save(documentsHash, policy) {
  await Database.query(
    'INSERT IGNORE INTO contribution_policies (documents_hash, policy_json) VALUES (?, ?)',
    [documentsHash, JSON.stringify(policy)]
  );
}

export default { find, save };

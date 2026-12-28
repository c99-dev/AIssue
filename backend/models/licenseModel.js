import Database from '../database/database.js';

async function findBySpdxId(licenseSpdxId) {
  if (!licenseSpdxId) return null;
  const [row] = await Database.query(
    'SELECT * FROM licenses WHERE license_spdx_id = ?',
    [licenseSpdxId]
  );
  if (!row) return null;
  return {
    licenseSpdxId: row.license_spdx_id,
    name: row.name,
    descriptionSummaryHtml: row.description_summary_html,
    permissions: row.permissions_json ?? [],
    conditions: row.conditions_json ?? [],
    limitations: row.limitations_json ?? [],
  };
}

export default { findBySpdxId };

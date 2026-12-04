import { pool } from '../config/database.js';
import type { Database } from '../utils/database.js';
import type { Complaint } from './entities.js';

export function list(
  values: [
    global: boolean,
    profileId: string,
    sectorId: string | null,
    status: Complaint['status'] | null,
    tagId: string | null,
    limit: number,
    offset: number,
  ],
  db: Database = pool,
) {
  return db.query<Complaint>(
    `SELECT c.id, c.response_id, c.comment, c.contact, c.contact_consent, c.status, c.created_at, sv.sector_id,
      COALESCE((SELECT json_agg(json_build_object('questionId', rt.question_id, 'label', COALESCE(rt.tag_label, 'Outros'), 'description', rt.other_description) ORDER BY rt.created_at)
        FROM response_tags rt WHERE rt.response_id = r.id), '[]'::json) AS tags
      FROM complaints c JOIN responses r ON r.id = c.response_id JOIN surveys sv ON sv.id = r.survey_id
      WHERE ($1::boolean OR sv.sector_id IN (SELECT sector_id FROM sector_managers WHERE profile_id = $2)) AND ($3::uuid IS NULL OR sv.sector_id = $3)
        AND ($4::complaint_status IS NULL OR c.status = $4)
        AND ($5::uuid IS NULL OR EXISTS (SELECT 1 FROM response_tags rt WHERE rt.response_id = r.id AND rt.tag_id = $5))
      ORDER BY c.created_at DESC LIMIT $6 OFFSET $7`,
    values,
  );
}

export function findOwner(values: [id: string], db: Database = pool) {
  return db.query<{ sector_id: string; status: Complaint['status'] }>(
    'SELECT sv.sector_id, c.status FROM complaints c JOIN responses r ON r.id = c.response_id JOIN surveys sv ON sv.id = r.survey_id WHERE c.id = $1 FOR UPDATE OF c',
    values,
  );
}

export function insertAudit(values: [actorId: string, action: string, module: string, recordId: string, beforeValues: object, afterValues: object], db: Database = pool) {
  return db.query('INSERT INTO audit_logs (actor_id, action, module, record_id, before_values, after_values) VALUES ($1, $2, $3, $4, $5, $6)', values);
}

export function updateStatus(
  values: [id: string, status: Complaint['status']],
  db: Database = pool,
) {
  return db.query<Pick<Complaint, 'id' | 'status' | 'updated_at'>>(
    'UPDATE complaints SET status = $2, updated_at = now() WHERE id = $1 RETURNING id, status, updated_at',
    values,
  );
}

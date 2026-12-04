import { pool } from '../config/database.js';
import type { Database } from '../utils/database.js';

export function list(db: Database = pool) {
  return db.query<{ id: string; label: string; active: boolean }>(
    'SELECT id, label, active FROM tags ORDER BY label',
  );
}

export function countActive(values: [ids: string[]], db: Database = pool) {
  return db.query<{ count: number }>('SELECT count(*)::int AS count FROM tags WHERE id = ANY($1::uuid[]) AND active = true', values);
}

export function insert(values: [label: string], db: Database = pool) {
  return db.query<{ id: string; label: string; active: boolean }>(
    'INSERT INTO tags (label) VALUES ($1) RETURNING id, label, active', values,
  );
}

export function find(values: [id: string], db: Database = pool) {
  return db.query<{ id: string; label: string; active: boolean }>(
    'SELECT id, label, active FROM tags WHERE id = $1 FOR UPDATE', values,
  );
}

export function update(values: [id: string, label: string | null, active: boolean | null], db: Database = pool) {
  return db.query<{ id: string; label: string; active: boolean }>(
    'UPDATE tags SET label = COALESCE($2, label), active = COALESCE($3, active), updated_at = now() WHERE id = $1 RETURNING id, label, active', values,
  );
}

export async function replaceQuestionTags(values: [questionId: string, tags: { id: string; triggerMaxScore: number }[]], db: Database = pool) {
  await db.query('DELETE FROM question_tags WHERE question_id = $1', [values[0]]);
  for (const tag of values[1])
    await db.query('INSERT INTO question_tags (question_id, tag_id, trigger_max_score) VALUES ($1, $2, $3)', [values[0], tag.id, tag.triggerMaxScore]);
}

export function insertAudit(values: [actorId: string, action: string, module: string, recordId: string | null, beforeValues: object, afterValues: object], db: Database = pool) {
  return db.query(
    'INSERT INTO audit_logs (actor_id, action, module, record_id, before_values, after_values) VALUES ($1, $2, $3, $4, $5, $6)', values,
  );
}

export function auditList(values: [actorId: string | null, from: string | null, to: string | null, module: string | null, action: string | null, limit: number], db: Database = pool) {
  return db.query(
    `SELECT a.id, a.actor_id, p.full_name AS actor_name, a.occurred_at, a.action, a.module, a.record_id, a.outcome, a.before_values, a.after_values
      FROM audit_logs a LEFT JOIN profiles p ON p.id = a.actor_id
      WHERE ($1::uuid IS NULL OR a.actor_id = $1) AND ($2::timestamptz IS NULL OR a.occurred_at >= $2)
        AND ($3::timestamptz IS NULL OR a.occurred_at < $3) AND ($4::text IS NULL OR a.module = $4)
        AND ($5::text IS NULL OR a.action = $5) ORDER BY a.occurred_at DESC LIMIT $6`, values,
  );
}

import { pool } from '../config/database.js';
import type { Database } from '../utils/database.js';
import type { Question, QuestionView } from './entities.js';

const tagAggregation = `COALESCE((SELECT json_agg(json_build_object('id', t.id, 'label', t.label, 'triggerMaxScore', qt.trigger_max_score) ORDER BY t.label)
  FROM question_tags qt JOIN tags t ON t.id = qt.tag_id WHERE qt.question_id = q.id AND t.active = true), '[]'::json) AS tags`;

export function listAll(db: Database = pool) {
  return db.query<QuestionView & { tags: { id: string; label: string; triggerMaxScore: number }[] }>(
    `SELECT q.id, q.text, q.kind, q.sector_id, q.position, q.active, ${tagAggregation} FROM questions q WHERE q.active = true ORDER BY q.position, q.id`,
  );
}

export function listAssigned(values: [profileId: string], db: Database = pool) {
  return db.query<QuestionView & { tags: { id: string; label: string; triggerMaxScore: number }[] }>(
    `SELECT q.id, q.text, q.kind, q.sector_id, q.position, q.active, ${tagAggregation} FROM questions q WHERE q.active = true AND (q.sector_id IS NULL OR q.sector_id IN (SELECT sector_id FROM sector_managers WHERE profile_id = $1)) ORDER BY q.position, q.id`,
    values,
  );
}

export function insert(
  values: [text: string, position: number, sectorId: string | null],
  db: Database = pool,
) {
  return db.query<QuestionView>(
    "INSERT INTO questions (text, position, sector_id, kind, required) VALUES ($1, $2, $3, 'rating', false) RETURNING id, text, kind, sector_id, position, active",
    values,
  );
}

export function findOwner(values: [id: string], db: Database = pool) {
  return db.query<{ sector_id: string | null }>(
    'SELECT sector_id FROM questions WHERE id = $1',
    values,
  );
}

export function deactivate(values: [id: string, active: false], db: Database = pool) {
  return db.query<Pick<Question, 'id' | 'active'>>(
    "UPDATE questions SET active = $2 WHERE id = $1 AND kind = 'rating' RETURNING id, active",
    values,
  );
}

export function getQuestionTags(values: [questionId: string], db: Database = pool) {
  return db.query<{ id: string; trigger_max_score: number }>(
    'SELECT tag_id AS id, trigger_max_score FROM question_tags WHERE question_id = $1 ORDER BY tag_id', values,
  );
}

export function activateOrDeactivate(values: [id: string], db: Database = pool) {
  return db.query<Pick<Question, 'id' | 'active'>>(
    "UPDATE questions SET active = false WHERE id = $1 AND kind = 'rating' RETURNING id, active", values,
  );
}

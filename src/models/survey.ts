import { pool } from '../config/database.js';
import type { Database } from '../utils/database.js';
import type {
  PublicSurveyRow,
  SurveyResponse,
  Answer,
  NotificationJob,
  SubmissionKey,
  Survey,
  ManagedSurvey,
} from './entities.js';

export function list(db: Database = pool) {
  return db.query<ManagedSurvey>(
    "SELECT sv.id, sv.title, sv.status, sv.sector_id, s.name AS sector_name, s.slug AS sector_slug FROM surveys sv JOIN sectors s ON s.id = sv.sector_id WHERE sv.status <> 'archived' ORDER BY sv.created_at DESC, sv.id",
  );
}

export function archive(values: [surveyId: string], db: Database = pool) {
  // Waits for submissions holding FOR SHARE before unpublishing; history is preserved.
  return db.query<Pick<Survey, 'id'>>(
    "UPDATE surveys SET status = 'archived' WHERE id = $1 RETURNING id",
    values,
  );
}

export function findPublic(values: [slug: string], db: Database = pool) {
  return db.query<PublicSurveyRow>(
    `SELECT sv.id AS survey_id, sv.title, sv.tablet_reset_seconds, s.id AS sector_id, s.name AS sector_name,
      COALESCE(json_agg(json_build_object('id', q.id, 'text', q.text, 'kind', q.kind, 'required', q.required, 'sectorId', q.sector_id,
        'tags', COALESCE((SELECT json_agg(json_build_object('id', t.id, 'label', t.label, 'triggerMaxScore', qt.trigger_max_score) ORDER BY t.label)
          FROM question_tags qt JOIN tags t ON t.id = qt.tag_id WHERE qt.question_id = q.id AND t.active = true), '[]'::json)) ORDER BY q.position) FILTER (WHERE q.id IS NOT NULL), '[]') AS questions
    FROM surveys sv JOIN sectors s ON s.id = sv.sector_id
    LEFT JOIN questions q ON (q.sector_id = s.id OR q.sector_id IS NULL) AND q.active = true
    WHERE s.slug = $1 AND s.active = true AND sv.status = 'published'
    GROUP BY sv.id, s.id`,
    values,
  );
}

export function lockPublished(values: [slug: string], db: Database = pool) {
  return db.query<{ survey_id: string; sector_id: string }>(
    `SELECT sv.id AS survey_id, s.id AS sector_id FROM surveys sv JOIN sectors s ON s.id = sv.sector_id
      WHERE s.slug = $1 AND s.active = true AND sv.status = 'published' FOR SHARE`,
    values,
  );
}

export function reserveKey(
  values: [surveyId: string, submissionId: string, hash: string],
  db: Database = pool,
) {
  return db.query<{ submission_id: string }>(
    'INSERT INTO submission_keys (survey_id, submission_id, session_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING submission_id',
    values,
  );
}

export function findKey(values: [surveyId: string, submissionId: string], db: Database = pool) {
  return db.query<{ response_id: string | null }>(
    'SELECT response_id FROM submission_keys WHERE survey_id = $1 AND submission_id = $2',
    values,
  );
}

export function findRequiredQuestions(values: [sectorId: string], db: Database = pool) {
  return db.query<{ id: string }>(
    "SELECT id FROM questions WHERE active = true AND required = true AND kind = 'rating' AND (sector_id = $1 OR sector_id IS NULL)",
    values,
  );
}

export function findApplicableQuestions(
  values: [questionIds: string[], sectorId: string],
  db: Database = pool,
) {
  return db.query<{ id: string }>(
    "SELECT id FROM questions WHERE id = ANY($1::uuid[]) AND active = true AND kind = 'rating' AND (sector_id = $2 OR sector_id IS NULL)",
    values,
  );
}

export function insertResponse(
  values: [id: string, surveyId: string, nps: number],
  db: Database = pool,
) {
  return db.query<SurveyResponse>(
    `INSERT INTO responses (id, survey_id, nps, shift, attended_at)
      VALUES ($1, $2, $3,
        CASE WHEN extract(hour FROM now() AT TIME ZONE 'America/Sao_Paulo') >= 7 AND extract(hour FROM now() AT TIME ZONE 'America/Sao_Paulo') < 12 THEN 'morning'::work_shift
          WHEN extract(hour FROM now() AT TIME ZONE 'America/Sao_Paulo') >= 12 AND extract(hour FROM now() AT TIME ZONE 'America/Sao_Paulo') < 19 THEN 'afternoon'::work_shift
          ELSE 'night'::work_shift END,
        now())`,
    values,
  );
}

export async function allowedTags(values: [questionId: string, score: number, tagIds: string[]], db: Database = pool) {
  return db.query<{ id: string; label: string }>(
    `SELECT qt.tag_id AS id, t.label FROM question_tags qt JOIN tags t ON t.id = qt.tag_id
      WHERE qt.question_id = $1 AND qt.trigger_max_score >= $2 AND t.active = true AND qt.tag_id = ANY($3::uuid[])`,
    values,
  );
}

export function questionTagThreshold(values: [questionId: string], db: Database = pool) {
  return db.query<{ trigger_max_score: number | null }>(
    'SELECT max(qt.trigger_max_score)::int AS trigger_max_score FROM question_tags qt JOIN tags t ON t.id = qt.tag_id WHERE qt.question_id = $1 AND t.active = true', values,
  );
}

export function insertResponseTag(
  values: [responseId: string, questionId: string, tagId: string, label: string], db: Database = pool,
) {
  return db.query(
    'INSERT INTO response_tags (response_id, question_id, tag_id, tag_label) VALUES ($1, $2, $3, $4)', values,
  );
}

export function insertOtherFeedback(values: [responseId: string, questionId: string, description: string], db: Database = pool) {
  return db.query(
    'INSERT INTO response_tags (response_id, question_id, other_description) VALUES ($1, $2, $3)', values,
  );
}

export function insertAudit(values: [actorId: string | null, action: string, module: string, recordId: string, beforeValues: object, afterValues: object], db: Database = pool) {
  return db.query(
    'INSERT INTO audit_logs (actor_id, action, module, record_id, before_values, after_values) VALUES ($1, $2, $3, $4, $5, $6)',
    values,
  );
}

export function insertAnswer(
  values: [responseId: string, score: number, questionId: string, text: string],
  db: Database = pool,
) {
  return db.query<Answer>(
    'INSERT INTO answers (response_id, question_id, value, question_text) SELECT $1, id, $2, $4 FROM questions WHERE id = $3',
    values,
  );
}

export function insertComplaint(
  values: [
    responseId: string,
    comment: string | null | undefined,
    contact: string | null,
    consent: boolean,
  ],
  db: Database = pool,
) {
  return db.query<{ id: string }>(
    'INSERT INTO complaints (response_id, comment, contact, contact_consent) VALUES ($1, $2, $3, $4) RETURNING id',
    values,
  );
}

export function insertNotification(values: [complaintId: string], db: Database = pool) {
  return db.query<NotificationJob>(
    'INSERT INTO notification_jobs (complaint_id) VALUES ($1)',
    values,
  );
}

export function completeKey(
  values: [surveyId: string, submissionId: string, responseId: string],
  db: Database = pool,
) {
  return db.query<SubmissionKey>(
    'UPDATE submission_keys SET response_id = $3 WHERE survey_id = $1 AND submission_id = $2',
    values,
  );
}

export function publish(
  values: [sectorId: string, title: string, resetSeconds: number],
  db: Database = pool,
) {
  return db.query<Survey>(
    "INSERT INTO surveys (sector_id, title, tablet_reset_seconds, status, published_at) VALUES ($1, $2, $3, 'published', now()) RETURNING id, sector_id, title, status, tablet_reset_seconds",
    values,
  );
}

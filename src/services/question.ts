import { transaction } from '../utils/database.js';
import * as model from '../models/question.js';
import * as tagModel from '../models/tag.js';
import { type Principal } from '../infrastructure/auth.js';
import { badRequest, forbidden, notFound } from '../domain/errors.js';
import { assertSectorAccess } from './access.js';
import { type QuestionInput, type questionUpdateSchema } from '../validators/question.js';
import type { z } from 'zod';
export async function list(principal: Principal) {
  const result = ['admin', 'ombudsman'].includes(principal.role)
    ? await model.listAll()
    : await model.listAssigned([principal.id]);
  return result.rows;
}

export async function create(principal: Principal, input: QuestionInput) {
  if (principal.role === 'sector_manager') {
    if (!input.sector_id) throw forbidden();
    if (input.tags?.length) throw forbidden();
  } else if (!['admin', 'ombudsman'].includes(principal.role)) throw forbidden();
  return transaction(async (client) => {
    if (principal.role === 'sector_manager') await assertSectorAccess(client, principal, input.sector_id!);
    const result = await model.insert([input.text, input.position, input.sector_id], client);
    const question = result.rows[0]!;
    if (input.tags?.length) {
      if (new Set(input.tags.map((tag) => tag.id)).size !== input.tags.length || (await tagModel.countActive([input.tags.map((tag) => tag.id)], client)).rows[0]!.count !== input.tags.length) throw badRequest('Question tags must be unique and active');
      await tagModel.replaceQuestionTags([question.id, input.tags], client);
    }
    await tagModel.insertAudit([principal.id, 'create', 'questions', question.id, {}, { text: question.text, sector_id: question.sector_id, tagIds: input.tags?.map((tag) => tag.id) ?? [] }], client);
    return question;
  });
}

export async function update(principal: Principal, questionId: string, input: z.infer<typeof questionUpdateSchema>) {
  if (principal.role === 'sector_manager') {
    const owner = await model.findOwner([questionId]);
    if (!owner.rowCount || !owner.rows[0]!.sector_id) throw forbidden();
    if (input.tags !== undefined) throw forbidden();
  } else if (!['admin', 'ombudsman'].includes(principal.role)) throw forbidden();
  return transaction(async (client) => {
    const owner = await model.findOwner([questionId], client);
    if (!owner.rowCount) throw notFound();
    if (principal.role === 'sector_manager') await assertSectorAccess(client, principal, owner.rows[0]!.sector_id as string);
    const beforeTags = await model.getQuestionTags([questionId], client);
    let updated = { id: questionId, active: true };
    if (input.active === false) {
      const result = await model.activateOrDeactivate([questionId], client);
      if (!result.rowCount) throw notFound();
      updated = result.rows[0]!;
    }
    if (input.tags !== undefined) {
      if (new Set(input.tags.map((tag) => tag.id)).size !== input.tags.length || (await tagModel.countActive([input.tags.map((tag) => tag.id)], client)).rows[0]!.count !== input.tags.length) throw badRequest('Question tags must be unique and active');
      await tagModel.replaceQuestionTags([questionId, input.tags], client);
    }
    await tagModel.insertAudit([principal.id, input.active === false ? 'deactivate' : 'update', 'questions', questionId,
      { tags: beforeTags.rows }, { active: updated.active, tags: input.tags ?? beforeTags.rows }], client);
    return updated;
  });
}

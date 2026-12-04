import { transaction } from '../utils/database.js';
import { forbidden, notFound } from '../domain/errors.js';
import type { Principal } from '../infrastructure/auth.js';
import * as model from '../models/tag.js';
import type { AuditQuery } from '../validators/tag.js';

function canManage(principal: Principal) {
  if (!['admin', 'ombudsman'].includes(principal.role)) throw forbidden();
}

export async function list(principal: Principal) {
  const rows = (await model.list()).rows;
  return ['admin', 'ombudsman'].includes(principal.role) ? rows : rows.filter((tag) => tag.active);
}

export async function create(principal: Principal, label: string) {
  canManage(principal);
  return transaction(async (client) => {
    const tag = (await model.insert([label], client)).rows[0]!;
    await model.insertAudit([principal.id, 'create', 'tags', tag.id, {}, { label: tag.label, active: true }], client);
    return tag;
  });
}

export async function update(principal: Principal, id: string, input: { label?: string | undefined; active?: boolean | undefined }) {
  canManage(principal);
  return transaction(async (client) => {
    const current = await model.find([id], client);
    if (!current.rowCount) throw notFound();
    const before = current.rows[0]!;
    const updated = (await model.update([id, input.label ?? null, input.active ?? null], client)).rows[0]!;
    await model.insertAudit([principal.id, 'update', 'tags', id, { label: before.label, active: before.active }, { label: updated.label, active: updated.active }], client);
    return updated;
  });
}

export async function audit(principal: Principal, query: AuditQuery) {
  if (principal.role !== 'admin') throw forbidden();
  return (await model.auditList([query.actorId ?? null, query.from ?? null, query.to ?? null, query.module ?? null, query.action ?? null, query.limit])).rows;
}

import * as model from '../models/settings.js';
import type { Principal } from '../infrastructure/auth.js';
import type { SettingsInput } from '../validators/settings.js';
import { forbidden } from '../domain/errors.js';
import { transaction } from '../utils/database.js';
import * as auditModel from '../models/tag.js';

export async function get(principal: Principal) {
  if (!['admin', 'ombudsman'].includes(principal.role)) throw forbidden();
  return (await model.find()).rows[0] ?? { notification_emails: [], notifications_enabled: false };
}
export async function update(principal: Principal, input: SettingsInput) {
  if (!['admin', 'ombudsman'].includes(principal.role)) throw forbidden();
  return transaction(async (client) => {
    const before = (await model.find(client)).rows[0] ?? { notification_emails: [], notifications_enabled: false };
    const updated = (await model.save(input, client)).rows[0]!;
    await auditModel.insertAudit([principal.id, 'update', 'settings', null,
      { notifications_enabled: before.notifications_enabled, recipient_count: before.notification_emails.length },
      { notifications_enabled: updated.notifications_enabled, recipient_count: updated.notification_emails.length }], client);
    return updated;
  });
}

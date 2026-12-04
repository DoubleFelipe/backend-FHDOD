import { z } from 'zod';
import { id } from './common.js';

export const tagParams = z.object({ id }).strict();
export const auditQuery = z.object({
  actorId: id.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  module: z.string().trim().min(1).max(80).optional(),
  action: z.string().trim().min(1).max(80).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict().refine((value) => !value.from || !value.to || value.from < value.to);
export type AuditQuery = z.infer<typeof auditQuery>;
